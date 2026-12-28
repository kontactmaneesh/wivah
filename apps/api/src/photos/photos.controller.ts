import { FileInterceptor } from '@nestjs/platform-express';
import { UseInterceptors, UploadedFile } from '@nestjs/common';
import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Req, UseGuards, NotFoundException } from '@nestjs/common';
import { AdminPilotGuard, type AdminRequest } from '../admin/admin-pilot.guard';
import { AllowPasswordPilot } from '../auth/password-pilot.guard';
import { SessionAuthGuard, type AuthenticatedRequest } from '../auth/session-auth.guard';
import { PrismaService } from '../database/prisma.service';
import { PublicProfilesService } from '../profiles/public-profiles.service';
import { PhotosService } from './photos.service';
import { PhotoStore } from './photo-store';

const selection = {id:true,processing:true,moderation:true,guest:true,position:true,reason:true};
const uuid = new ParseUUIDPipe();

@Controller('photos')
@UseGuards(SessionAuthGuard)
@AllowPasswordPilot()
export class OwnerPhotosController {
 constructor(private db:PrismaService,private photos:PhotosService,private store:PhotoStore,private profiles:PublicProfilesService){}
 @Get('mine/:profile')
 @Header('Cache-Control','private, no-store')
 list(@Req() req:AuthenticatedRequest,@Param('profile',uuid) profileId:string) {
  return this.db.memberPhoto.findMany({where:{revision:{profileId,profile:{createdByUserId:req.authenticatedUserId}},processing:{not:'REMOVED'}},select:selection,orderBy:[{position:'asc'},{id:'asc'}]});
 }
 @Post('mine/:profile')
 reserve(@Req() req:AuthenticatedRequest,@Param('profile',uuid) profile:string,@Body() body:{size:number;type:string;guest:boolean}) {
  return this.photos.reserve(req.authenticatedUserId,profile,body.size,body.type,body.guest);
 }
 @Post(':id/confirm')
 @UseInterceptors(FileInterceptor('photo',{limits:{fileSize:5000000,files:1,fields:0}}))
 confirm(@Req() req:AuthenticatedRequest,@Param('id',uuid) id:string,@UploadedFile() file?:{buffer:Buffer}) {
  return this.photos.confirm(req.authenticatedUserId,id,file?.buffer);
 }
 @Post('mine/:profile/:id')
 manage(@Req() req:AuthenticatedRequest,@Param('profile',uuid) profile:string,@Param('id',uuid) id:string,@Body('action') action:string) {
  return this.photos.manage(req.authenticatedUserId,profile,id,action);
 }
 @Get('owner/:id')
 @Header('Cache-Control','private, no-store')
 async own(@Req() req:AuthenticatedRequest,@Param('id',uuid) id:string) {
  const row=await this.db.memberPhoto.findFirst({where:{id,processing:'READY',revision:{profile:{createdByUserId:req.authenticatedUserId}}}});
  if(!row) throw new NotFoundException();
  return this.store.view(id+'/thumb');
 }
 @Get('member/:profile/:id/:size')
 @Header('Cache-Control','private, no-store')
 async member(@Req() req:AuthenticatedRequest,@Param('profile',uuid) profile:string,@Param('id',uuid) id:string,@Param('size') size:string) {
  const {data}=await this.profiles.getMemberSummary(profile,req.authenticatedUserId);
  if(!data.photoIds?.includes(id)||!['thumb','display'].includes(size)) throw new NotFoundException();
  return this.store.view(id+'/'+size);
 }
}

@Controller('public/photos')
export class GuestPhotosController {
 constructor(private profiles:PublicProfilesService,private store:PhotoStore){}
 @Get(':profile/:id/:size')
 @Header('Cache-Control','private, no-store')
 async guest(@Param('profile',uuid) profile:string,@Param('id',uuid) id:string,@Param('size') size:string) {
  const {data}=await this.profiles.getPublicSummary(profile);
  if(!data.photoIds?.includes(id)||!['thumb','display'].includes(size)) throw new NotFoundException();
  return this.store.view(id+'/'+size);
 }
}

@Controller('admin/photos')
@UseGuards(AdminPilotGuard)
export class AdminPhotosController {
 constructor(private db:PrismaService,private photos:PhotosService,private store:PhotoStore){}
 @Get()
 @Header('Cache-Control','private, no-store')
 list(@Req() req:AdminRequest) {
  return this.db.memberPhoto.findMany({where:{processing:'READY',moderation:'PENDING_REVIEW',revision:{profile:{createdByUserId:{not:req.authenticatedUserId}}}},select:{id:true,revision:{select:{displayName:true}}},orderBy:{createdAt:'asc'},take:20});
 }
 @Get(':id')
 @Header('Cache-Control','private, no-store')
 async image(@Req() req:AdminRequest,@Param('id',uuid) id:string) {
  const row=await this.db.memberPhoto.findFirst({where:{id,processing:'READY',moderation:'PENDING_REVIEW',revision:{profile:{createdByUserId:{not:req.authenticatedUserId}}}}});
  if(!row) throw new NotFoundException();
  return this.store.view(id+'/display');
 }
 @Post(':id')
 decide(@Req() req:AdminRequest,@Param('id',uuid) id:string,@Body() body:{decision:string;reason?:string}) {
  return this.photos.decide(req.authenticatedUserId,id,body.decision,body.reason);
 }
}
