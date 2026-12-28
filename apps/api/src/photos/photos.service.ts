import { Injectable, ConflictException, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PhotoStore, formats, limit } from './photo-store';
import { randomUUID } from 'node:crypto';

const active = { processing: { in: ['UPLOADING','PROCESSING','READY'] }, OR: [{moderation:null},{moderation:{in:['APPROVED','PENDING_REVIEW']}}] };
@Injectable()
export class PhotosService {
  constructor(private db: PrismaService, private store: PhotoStore) {}

  async reserve(user:string, profileId:string, size:number, type:string, guest:boolean) {
    if(!Number.isInteger(size)||size<1||size>limit||!formats.includes(type)||typeof guest!=='boolean') throw new BadRequestException('Choose a JPEG, PNG or WebP up to 5 MB.');
    const id=randomUUID();
    return this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${profileId}::uuid FOR UPDATE`;
      const profile=await tx.profile.findFirst({where:{id:profileId,createdByUserId:user},include:{revisions:{orderBy:{revisionNumber:'desc'},take:1}}});
      if(!profile) throw new NotFoundException();
      const revisionId=profile.publishedRevisionId ?? profile.revisions[0]?.id;
      if(!revisionId) throw new ConflictException();
      const count=await tx.memberPhoto.count({where:{revision:{profileId},...active}});
      if(count>=5) throw new ConflictException('You have reached the 5-photo limit. Remove a photo first.');
      const url=await this.store.upload(id,size,type);
      await tx.memberPhoto.create({data:{id,revisionId,guest,position:count}});
      return {id,url};
    });
  }

  async confirm(user:string,id:string,bytes?:Buffer) {
    const row=await this.db.memberPhoto.findFirst({where:{id,revision:{profile:{createdByUserId:user}}}});
    if(!row) throw new NotFoundException();
    if(row.processing==='PROCESSING'||row.processing==='READY') return;
    if(row.processing!=='UPLOADING'||Date.now()-row.createdAt.getTime()>=86400000) throw new ConflictException('Upload expired. Choose the photo again.');
    if(bytes) {
      if(process.env.R2_BUCKET || !bytes.length || bytes.length>limit) throw new BadRequestException();
      await this.store.put(id+'/source',bytes);
    }
    if(!await this.store.sourceExists(id)) throw new ConflictException('Upload is not available yet. Retry confirmation.');
    await this.db.$transaction(async tx => {
      const claimed = await tx.memberPhoto.updateMany({where:{id,processing:'UPLOADING',createdAt:{gt:new Date(Date.now()-86400000)}},data:{processing:'PROCESSING'}});
      if (!claimed.count) {
        const current = await tx.memberPhoto.findUnique({where:{id},select:{processing:true}});
        if (current?.processing !== 'PROCESSING' && current?.processing !== 'READY') throw new ConflictException();
      }
      await tx.photoJob.upsert({where:{jobKey:`process:${id}`},create:{jobKey:`process:${id}`,kind:'PROCESS_PHOTO',photoId:id},update:{}});
    });
  }

  async manage(user:string,profileId:string,id:string,action:string) {
    const removedKey=await this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM profiles WHERE id=${profileId}::uuid FOR UPDATE`;
      const rows=await tx.memberPhoto.findMany({where:{revision:{profileId,profile:{createdByUserId:user}},processing:{in:['READY','PROCESSING','UPLOADING','FAILED','EXPIRED']}},orderBy:[{position:'asc'},{id:'asc'}]});
      const index=rows.findIndex(p=>p.id===id);
      const photo=rows[index];
      if(!photo) throw new NotFoundException();
      if(action==='remove') {
        await tx.memberPhoto.update({where:{id},data:{processing:'REMOVED',guest:false}});
        return id;
      }
      if(photo.moderation!=='APPROVED') throw new ConflictException();
      if(action==='guest'||action==='private') {
        await tx.memberPhoto.update({where:{id},data:{guest:action==='guest'}});
        return;
      }
      if(action!=='primary' && action!=='earlier') throw new BadRequestException();
      rows.splice(index,1);
      rows.splice(action==='primary'?0:Math.max(0,index-1),0,photo);
      for(const [position,item] of rows.entries()) await tx.memberPhoto.update({where:{id:item.id},data:{position}});
      return null;
    });
    if(removedKey) await Promise.all(['source','thumb','display'].map((size)=>this.store.remove(removedKey+'/'+size)));
  }

  async decide(user:string,id:string,decision:string,reason?:string) {
    if(!['APPROVED','REJECTED'].includes(decision)|| (decision==='REJECTED' && (typeof reason!=='string'||!reason.trim()||reason.length>500))) throw new BadRequestException('Enter a rejection reason.');
    const result=await this.db.memberPhoto.updateMany({where:{id,processing:'READY',moderation:'PENDING_REVIEW',revision:{profile:{createdByUserId:{not:user}}}},data:{moderation:decision,reviewer:user,reviewedAt:new Date(),reason:decision==='REJECTED'?reason?.trim():null}});
    if(!result.count) throw new ConflictException('Refresh the review queue.');
  }
}
