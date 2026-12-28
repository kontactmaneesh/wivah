import { test, expect, type BrowserContext } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const api='http://127.0.0.1:3195/api/v1';
const statePath=join(process.cwd(),'apps/web/.playwright-e2e-state.json');
async function signInMember(context:BrowserContext) {
  const state=JSON.parse(await readFile(statePath,'utf8')) as {adminEmail:string;adminPassword:string};
  const email=`member-${crypto.randomUUID()}@example.test`;
  const response=await fetch(`${api}/auth/register`,{method:'POST',headers:{Origin:'http://127.0.0.1:5174','Content-Type':'application/json'},body:JSON.stringify({email,password:'Photo Member disposable passphrase',signupProfile:{displayName:'Synthetic Photo Member',gender:'WOMAN',dateOfBirth:'1994-04-12'}})});
  expect(response.status).toBe(201);
  const sessionCookie=response.headers.getSetCookie().find(value=>value.startsWith('wivah_session='))?.split(';')[0];
  expect(sessionCookie,`member registration failed with ${response.status}`).toBeTruthy();
  const csrfResponse=await fetch(`${api}/auth/csrf`,{headers:{Cookie:sessionCookie!,Origin:'http://127.0.0.1:5174'}});
  expect(csrfResponse.status,await csrfResponse.clone().text()).toBe(200);
  const csrfCookie=csrfResponse.headers.getSetCookie().find(value=>value.startsWith('wivah_csrf='))?.split(';')[0];
  await context.addCookies([sessionCookie!,csrfCookie!].map(value=>({name:value.split('=')[0],value:decodeURIComponent(value.split('=').slice(1).join('=')),domain:'127.0.0.1',path:'/'})));
  return {email,adminEmail:state.adminEmail,adminPassword:state.adminPassword};
}

async function syntheticPortrait(color:string) {
  return sharp({create:{width:160,height:200,channels:3,background:color}}).jpeg().toBuffer();
}

test('member photo management, admin review, and recovery work on desktop and mobile',async({page,context})=>{
  const credentials=await signInMember(context);
  let markEntered!:()=>void;
  let releaseRequest!:()=>void;
  const photoRequestEntered=new Promise<void>(resolve=>{markEntered=resolve;});
  const holdPhotoRequest=new Promise<void>(resolve=>{releaseRequest=resolve;});
  await page.route('**/photos/mine/**',async route=>{
    if(route.request().method()==='GET') { markEntered(); await holdPhotoRequest; }
    await route.continue();
  });
  await page.goto('/member/profiles');
  await expect(page.getByRole('heading',{name:'Your profiles'})).toBeVisible();
  await photoRequestEntered;
  await expect(page.getByText('Loading your photos…')).toBeVisible();
  releaseRequest();
  await page.waitForResponse(response=>response.url().includes('/photos/mine/')&&response.request().method()==='GET');
  await expect(page.getByText('0 of 5 photo slots used')).toBeVisible();
  await page.unroute('**/photos/mine/**');
  const photoInput=page.getByLabel('Choose photo');
  const rejected=Buffer.from('not a portrait');
  await photoInput.setInputFiles({name:'invalid.gif',mimeType:'image/gif',buffer:rejected});
  await expect(page.getByRole('alert')).toContainText('Choose a JPEG, PNG or WebP photo up to 5 MB.');
  const firstPortrait=await syntheticPortrait('#a45b72');
  await photoInput.setInputFiles({name:'synthetic-one.jpg',mimeType:'image/jpeg',buffer:firstPortrait});
  await expect(page.getByAltText('Private preview of the photo you selected')).toBeVisible();
  await page.getByLabel('Allow guest preview after approval').check();
  let failedOnce=false;
  await page.route('**/photos/mine/*',async route=>{
    if(route.request().method()==='POST'&&!failedOnce) { failedOnce=true; await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'Temporary upload service error.'})}); return; }
    await route.continue();
  });
  await page.getByRole('button',{name:'Submit for review'}).click();
  await expect(page.getByRole('alert')).toContainText('Temporary upload service error.');
  await page.unroute('**/photos/mine/*');
  await page.getByRole('button',{name:'Submit for review'}).click();
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('Photo uploaded. It is being checked for review.');
  await expect(page.getByText('Pending review')).toBeVisible({timeout:15000});

  const adminContext=await context.browser()!.newContext();
  const adminPage=await adminContext.newPage();
  await adminPage.goto('/admin/login');
  await adminPage.getByLabel('Email').fill(credentials.adminEmail);
  await adminPage.getByLabel('Password').fill(credentials.adminPassword);
  await adminPage.getByRole('button',{name:'Sign in'}).click();
  await expect(adminPage).toHaveURL(/\/admin\/reviews$/);
  await adminPage.goto('/admin/photos');
  await expect(adminPage.getByRole('heading',{name:'Photo review queue'})).toBeVisible();
  await adminPage.getByLabel('Rejection feedback').fill('Synthetic rejection feedback');
  await adminPage.getByRole('button',{name:'Approve'}).click();
  await expect(adminPage.getByText('No photos are waiting for review.')).toBeVisible();

  await page.reload();
  await expect(page.getByText('Approved',{exact:true})).toBeVisible();
  await expect(page.getByText('Guest preview on')).toBeVisible();
  const secondPortrait=await syntheticPortrait('#5277a4');
  await photoInput.setInputFiles({name:'synthetic-two.jpg',mimeType:'image/jpeg',buffer:secondPortrait});
  await page.getByRole('button',{name:'Submit for review'}).click();
  await expect(page.getByText('Pending review')).toBeVisible({timeout:15000});
  await adminPage.reload();
  await expect(adminPage.getByRole('button',{name:'Reject'})).toBeDisabled();
  await adminPage.getByLabel('Rejection feedback').fill('Synthetic image needs a clearer portrait.');
  await adminPage.getByRole('button',{name:'Reject'}).click();
  await expect(adminPage.getByText('No photos are waiting for review.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Rejected',{exact:true})).toBeVisible();
  await expect(page.getByText('Synthetic image needs a clearer portrait.')).toBeVisible();
  const thirdPortrait=await syntheticPortrait('#7d9b55');
  await photoInput.setInputFiles({name:'synthetic-three.jpg',mimeType:'image/jpeg',buffer:thirdPortrait});
  await page.getByRole('button',{name:'Submit for review'}).click();
  await expect(page.getByText('Pending review')).toBeVisible({timeout:15000});
  await adminPage.reload();
  await adminPage.getByRole('button',{name:'Approve'}).click();
  await expect(adminPage.getByText('No photos are waiting for review.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Approved',{exact:true}).nth(1)).toBeVisible();
  await page.getByRole('button',{name:'Set primary'}).last().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('Photo order updated.');
  await page.locator('article').filter({has:page.getByText('Approved',{exact:true})}).last().getByRole('button',{name:'Remove photo'}).click();
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('Photo removed.');
  await expect(page.getByText('1 of 5 photo slots used')).toBeVisible();

  const cancelPortrait=await syntheticPortrait('#7a7462');
  await photoInput.setInputFiles({name:'synthetic-cancel.jpg',mimeType:'image/jpeg',buffer:cancelPortrait});
  let confirmEntered!:()=>void;
  let finishConfirm!:()=>void;
  const confirmRequestEntered=new Promise<void>(resolve=>{confirmEntered=resolve;});
  const waitToFinishConfirm=new Promise<void>(resolve=>{finishConfirm=resolve;});
  await page.route('**/photos/*/confirm',async route=>{
    confirmEntered();
    await waitToFinishConfirm;
    try { await route.fulfill({status:201,contentType:'application/json',body:'{}'}); } catch { /* the browser cancelled this request */ }
  });
  await page.getByRole('button',{name:'Submit for review'}).click();
  await confirmRequestEntered;
  await page.getByRole('button',{name:'Cancel upload'}).click();
  await expect(page.getByRole('alert')).toHaveText('Upload cancelled. The reserved photo slot was released.');
  await expect(page.getByText('1 of 5 photo slots used')).toBeVisible();
  finishConfirm();
  await page.unroute('**/photos/*/confirm');

  const galleryProfileId=crypto.randomUUID();
  const galleryPhotoIds=[crypto.randomUUID(),crypto.randomUUID()];
  const gallerySummary={data:{id:galleryProfileId,visibility:'PUBLIC',displayName:'Synthetic gallery profile',age:32,gender:'WOMAN',maritalStatus:'NEVER_MARRIED',photoIds:galleryPhotoIds}};
  const dataImage='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="10" height="10"%3E%3Crect width="10" height="10" fill="%237a7462"/%3E%3C/svg%3E';
  await page.route(`**/member/profiles/${galleryProfileId}/summary`,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(gallerySummary)}));
  await page.route(`**/photos/member/${galleryProfileId}/*/display`,route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({url:dataImage})}));
  await page.route('**/shortlists/status*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:{savedProfileIds:[]},meta:{}})}));
  await page.goto(`/member/discover/${galleryProfileId}`);
  await expect(page.getByRole('group',{name:'2 approved profile photos'})).toBeVisible();
  await expect(page.getByRole('img',{name:'Approved profile photo 1 of 2 for Synthetic gallery profile'})).toBeVisible();
  await expect(page.getByRole('img',{name:'Approved profile photo 2 of 2 for Synthetic gallery profile'})).toBeVisible();

  const viewport=await page.evaluate(()=>({width:window.innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  expect(viewport.scrollWidth).toBeLessThanOrEqual(viewport.width+1);
  await expect(page.getByRole('heading',{name:'Synthetic gallery profile, 32'})).toBeVisible();
  await adminPage.close();
  await adminContext.close();
});
