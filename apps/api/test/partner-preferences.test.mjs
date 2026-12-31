import argon2 from 'argon2';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readdir, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

const webOrigin = 'http://127.0.0.1:5173';
const password = 'Fictional testing passphrase 462!';

test('private partner preferences', { timeout: 90000 }, async () => {
  const database = new URL(process.env.DATABASE_URL);
  assert.equal(database.hostname, '127.0.0.1');
  assert.equal(database.pathname, '/wivah_dev');
  const name = `wivah_preference_test_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: database.href });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  database.pathname = `/${name}`;
  database.search = '';
  const db = new pg.Client({ connectionString: database.href });
  let child;
  try {
    await db.connect();
    const migrations = new URL('../prisma/migrations/', import.meta.url);
    const folders = (await readdir(migrations, { withFileTypes: true })).filter((entry) => entry.isDirectory());
    const migrationNames = folders.map((entry) => entry.name).sort();

    const index = migrationNames.findIndex(folder => folder.endsWith('_member_partner_preferences'));
    assert.ok(index >= 0);
    const change = migrationNames[index];
    async function migrate(folders) {
      for (const folder of folders) {
        await db.query(await readFile(new URL(`${folder}/migration.sql`, migrations), 'utf8'));
      }
    }
    await migrate(migrationNames.slice(0, index));
    const owner = randomUUID();
    await db.query(`INSERT INTO users(id,email,status,"updatedAt") VALUES($1,'fixture@example.test','ACTIVE',now())`, [owner]);
    for (const [i, status] of ['DRAFT','PENDING_APPROVAL','APPROVED'].entries()) {
      const profile = randomUUID();
      const revision = randomUUID();
      await db.query(`INSERT INTO profiles(id,"createdByUserId",status,"profileCode","updatedAt")
        VALUES($1,$2,$3,$4,now())`, [profile, owner, status, 'WV-00000'+i]);
      await db.query(`INSERT INTO profile_revisions(id,"profileId","revisionNumber",status,"preferredHeightMinCm","preferredHeightMaxCm","updatedAt")
        VALUES($1,$2,1,$3,$4,$5,now())`, [revision,profile,status,160+i,180+i]);
      if (status === 'APPROVED') await db.query('UPDATE profiles SET "publishedRevisionId"=$1 WHERE id=$2',[revision,profile]);
    }
    const snapshot = async () => (await db.query('SELECT jsonb_strip_nulls(to_jsonb(r)) AS facts FROM profile_revisions r ORDER BY id')).rows;
    const original = await snapshot();
    for (let pass = 0; pass < 2; pass++) {
      await db.query(await readFile(new URL(`${change}/migration.sql`, migrations),'utf8'));
      assert.deepEqual(await snapshot(),original);
      const bounds = await db.query('SELECT "values", modes FROM partner_preferences ORDER BY "values"');
      assert.deepEqual(bounds.rows,[0,1,2].map(i=>({values:{height:{min:160+i,max:180+i}},modes:{}})));
      if (!pass) {
        await db.query(await readFile(new URL(`${change}/rollback.sql`, migrations),'utf8'));
        assert.deepEqual(await snapshot(),original);
      }
    }
    await migrate(migrationNames.slice(index + 1));
    const lookingForFolder = migrationNames.find((folder) => folder.endsWith('_member_looking_for'));
    assert.ok(lookingForFolder, 'Looking For migration is present');
    const beforeLookingForRollback = await db.query('SELECT "profileId", version, "values", modes FROM partner_preferences ORDER BY "profileId"');
    await db.query(await readFile(new URL(`${lookingForFolder}/rollback.sql`, migrations), 'utf8'));
    const afterLookingForRollback = await db.query('SELECT "profileId", version, "values", modes FROM partner_preferences ORDER BY "profileId"');
    assert.deepEqual(afterLookingForRollback.rows, beforeLookingForRollback.rows, 'rollback preserves all legacy preference data');
    await db.query(await readFile(new URL(`${lookingForFolder}/migration.sql`, migrations), 'utf8'));
    const afterLookingForReapply = await db.query('SELECT "profileId", version, "values", modes, "lookingFor", "lookingForConfirmedAt" FROM partner_preferences ORDER BY "profileId"');
    assert.deepEqual(afterLookingForReapply.rows.map(({ profileId, version, values, modes, lookingFor, lookingForConfirmedAt }) => ({ profileId, version, values, modes, lookingFor, lookingForConfirmedAt })), beforeLookingForRollback.rows.map(({ profileId, version, values, modes }) => ({ profileId, version, values, modes, lookingFor: null, lookingForConfirmedAt: null })), 'reapplication restores nullable fields without changing legacy values');
    const adminEmail=`photo-admin-${randomUUID()}@example.test`;
    const adminPassword='Local photo review pilot passphrase';
    const adminId=randomUUID();
    await db.query(`INSERT INTO users(id,email,"passwordHash",status,"updatedAt") VALUES($1,$2,$3,'ACTIVE',NOW())`,[adminId,adminEmail,await argon2.hash(adminPassword,{type:argon2.argon2id,memoryCost:19456,timeCost:2,parallelism:1})]);
    await db.query(`INSERT INTO user_roles("userId",role) VALUES($1,'ADMIN')`,[adminId]);

    const port = await availablePort();
    child = spawn(process.execPath, [new URL('../dist/src/main.js', import.meta.url).pathname], {
      env: { ...process.env, NODE_ENV: 'development', DATABASE_URL: database.href, PORT: String(port), WEB_ORIGIN: webOrigin, LOCAL_PASSWORD_AUTH_ENABLED: 'true', ADMIN_PILOT_ENABLED:'true', PASSWORD_PILOT_RATE_LIMIT_SECRET: randomBytes(32).toString('hex'), RESEND_API_KEY: '' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let logs = '';
    child.stdout.on('data', (chunk) => { logs += chunk; });
    child.stderr.on('data', (chunk) => { logs += chunk; });
    const base = `http://127.0.0.1:${port}/api/v1`;
    for (let i = 0; i < 50; i++) {
      try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* wait */ }
      if (i === 49) assert.fail(`API did not start: ${logs}`);
      await sleep(100);
    }

    async function call(path, { method = 'GET', body, cookie = '', csrf = '', origin = webOrigin } = {}) {
      const headers = { Origin: origin };
      if (body) headers['Content-Type'] = 'application/json';
      if (cookie) headers.Cookie = cookie;
      if (csrf) headers['X-CSRF-Token'] = csrf;
      const response = await fetch(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
      return { status: response.status, body: await response.json().catch(() => null), cookies: response.headers.getSetCookie(), headers: response.headers };
    }
    async function account({ mobileOnly = false } = {}) {
      const email = `shortlist-${randomUUID()}@example.test`;
      const mobileNumber = mobileOnly ? `+9190${String(randomInt(10000000, 99999999))}` : undefined;
      const identifier = mobileOnly ? { mobileNumber } : { email };
      const result = await call('/auth/register', { method: 'POST', body: { ...identifier, password, signupProfile: { displayName: 'Fictional Pilot', gender: 'MAN', dateOfBirth: '1990-04-12' } } });
      assert.equal(result.status, 201, JSON.stringify(result.body));
      const session = result.cookies.find((item) => item.startsWith('wivah_session='))?.split(';')[0];
      assert.ok(session);
      const csrfResult = await call('/auth/csrf', { cookie: session });
      assert.equal(csrfResult.status, 200);
      const csrfCookie = csrfResult.cookies.find((item) => item.startsWith('wivah_csrf='))?.split(';')[0];
      assert.ok(csrfCookie);
      return { email: mobileOnly ? null : email, mobileNumber, cookie: `${session}; ${csrfCookie}`, csrf: csrfResult.body.data.csrfToken };
    }

    const member = await account();
    const other = await account();
    const id = (await call('/profiles/me',member)).body.meta.primaryProfileId;
    const path = '/profiles/'+id+'/partner-preferences';
    const save = (body, proof=member) => call(path,{...proof, method:'PUT', body});
    const confirm = (body, proof=member, profileId=id) => call(`/profiles/${profileId}/partner-preferences/looking-for`,{...proof,method:'PUT',body});
    assert.equal((await call(path)).status,401);
    const height = {version:0,values:{height:{min:165,max:190}},modes:{height:'REQUIRED'}};
    assert.equal((await call(path,member)).body.data.version,0);
    assert.equal((await save(height,other)).status,404);
    assert.equal((await call(path,other)).status,404);
    assert.equal((await save(height,{cookie:member.cookie})).status,403);
    assert.equal((await save({...height,values:{height:{min:190,max:150}}})).status,400);
    assert.equal((await save({...height,values:{motherTongue:['UNKNOWN']},modes:{motherTongue:'REQUIRED'}})).status,400);
    const draft = (body) => call('/profiles/'+id+'/draft',{...member,method:'PATCH',body});
    const legacy = {preferredHeightMinCm:150, preferredHeightMaxCm:180};
    assert.equal((await draft(legacy)).status,200);
    assert.deepEqual((await call(path,member)).body.data.values,{height:{min:150,max:180}});
    assert.equal((await save(height,{...member,origin:'https://example.invalid'})).status,403);
    const both = await Promise.all([save(height),save(height)]);
    assert.deepEqual(both.map(r=>r.status).sort(),[200,409],JSON.stringify(both.map(r=>r.body)));
    for (const invalid of [
      {version:1,values:{age:{min:17}},modes:{age:'PREFERRED'}},
      {version:1,values:{age:{max:101}},modes:{age:'REQUIRED'}},
      {version:1,values:{age:{min:24}},modes:{}},
      {version:1,values:{location:[]},modes:{location:'REQUIRED'}},
      {version:1,values:{},modes:{age:'REQUIRED'}},
      {...height,profileId:id},
    ]) assert.equal((await save(invalid)).status,400);
    const values = {
      age:{min:25,max:35}, location:['Kochi'], religionCommunity:{religion:['HINDU'],community:['NAIR']},
      education:['MBA'], profession:['Architect'], motherTongue:['ML'], lifestyle:{smoking:['NO']},
      familyPreferences:{familyType:['JOINT']}, height:{min:165,max:190},
    };
    const modes = Object.fromEntries(Object.keys(values).map(key=>[key,'PREFERRED']));
    const full = await save({version:1,values,modes});
    assert.equal(full.status,200,JSON.stringify(full.body));
    assert.deepEqual(full.body.data.values,values);
    const older = await draft({...legacy,headline:'Updated draft headline'});
    assert.equal(older.status,200,JSON.stringify(older.body));
    assert.equal(older.body.data.revision.preferredHeightMinCm,165);
    assert.deepEqual((await call(path,member)).body.data.values,values);
    for (const route of ['/profiles/'+id+'/preview','/profiles/'+id+'/review-status','/photos/mine/'+id]) {
      const result = await call(route,member);
      assert.equal(result.status,200,route);
      assert.doesNotMatch(JSON.stringify(result.body),/preferredHeight|religionCommunity|partnerPreferences|motherTongue|PREFERRED/);
    }
    const clear = await save({version:2,values:{},modes:{}});
    assert.equal(clear.status,200);
    assert.deepEqual(clear.body.data.values,{});
    assert.equal((await save(height)).status,409);
    assert.equal((await draft(legacy)).body.data.revision.preferredHeightMinCm,null);
    assert.deepEqual((await call(path,member)).body.data.values,{});
    for (const invalid of [
      {religion:'HINDU',community:'SUNNI'}, {community:'NAIR'}, {smoking:'INVALID'},
      {motherTongues:[{code:'ML'},{code:'ML'}]}, {motherTongues:[{code:'TA',primary:true},{code:'ML',primary:true}]},
      {motherTongues:[{code:'ZZ'}]}, {familyType:'INVALID'},
    ]) assert.equal((await draft(invalid)).status,400,JSON.stringify(invalid));
    const facts = {
      religion:'HINDU', community:'NAIR', motherTongues:[{code:'ML',primary:true},{code:'TA'}],
      familyType:'JOINT', familyValues:'MODERATE', dietPreference:'VEGAN', smoking:'NO', alcohol:'OCCASIONALLY',
    };
    const saved = await draft(facts);
    assert.equal(saved.status,200,JSON.stringify(saved.body));
    assert.deepEqual(saved.body.data.revision.registeredSections,[]);
    assert.equal((await draft({registeredSections:['PUBLIC']})).status,400);
    const opted = await draft({registeredSections:['LIFESTYLE']});
    assert.deepEqual(opted.body.data.revision.registeredSections,['LIFESTYLE']);
    assert.deepEqual((await draft({registeredSections:[]})).body.data.revision.registeredSections,[]);
    const revisionId = saved.body.data.revision.id;
    const sectionRows = await db.query('SELECT visibility FROM profile_section_visibilities WHERE "profileId"=$1',[id]);
    assert.equal(sectionRows.rowCount,3);
    assert.ok(sectionRows.rows.every(row => row.visibility === 'PRIVATE'));
    const checkFacts = (revision) => {
      for (const [field,value] of Object.entries(facts)) assert.deepEqual(revision[field],value,field);
    };
    checkFacts(saved.body.data.revision);
    checkFacts((await draft({headline:'Preserve optional facts'})).body.data.revision);
    const privateFields = /preferredHeight|partnerPreferences|motherTongues|religion|community|familyValues|familyType|dietPreference|smoking|alcohol/;
    assert.doesNotMatch(JSON.stringify((await call('/profiles/'+id+'/preview',member)).body),privateFields);
    await db.query(`UPDATE profiles SET status='PENDING_APPROVAL' WHERE id=$1`,[id]);
    await db.query(`UPDATE profile_revisions SET status='PENDING_APPROVAL' WHERE "profileId"=$1`,[id]);
    assert.equal((await draft({smoking:'YES'})).status,409);
    const reviewSnapshot = await snapshot();
    assert.equal((await save({...height,version:3})).status,200);
    assert.deepEqual(await snapshot(),reviewSnapshot);
    assert.equal((await db.query('SELECT status FROM profiles WHERE id=$1',[id])).rows[0].status,'PENDING_APPROVAL');
    const adminLogin=await call('/admin/auth/login',{method:'POST',body:{email:adminEmail,password:adminPassword}});
    assert.equal(adminLogin.status,200);
    const adminSession=adminLogin.cookies.find(item=>item.startsWith('wivah_session='))?.split(';')[0];
    const adminCsrfCookie=adminLogin.cookies.find(item=>item.startsWith('wivah_csrf='))?.split(';')[0];
    assert.ok(adminSession && adminCsrfCookie,JSON.stringify(adminLogin.cookies.map(item=>item.split('=')[0])));
    const csrfResponse=await call('/admin/auth/csrf',{cookie:`${adminSession}; ${adminCsrfCookie}`});
    const rotatedCsrfCookie=csrfResponse.cookies.find(item=>item.startsWith('wivah_csrf='))?.split(';')[0] ?? adminCsrfCookie;
    const adminCookie=`${adminSession}; ${rotatedCsrfCookie}`;

    const adminProof = {cookie:adminCookie,csrf:csrfResponse.body.data.csrfToken};
    const queue = await call('/admin/profiles',adminProof);
    assert.equal(queue.status,200);
    assert.doesNotMatch(JSON.stringify(queue.body),privateFields);
    const review = await call('/admin/profiles/'+id,adminProof);
    assert.equal(review.status,200);
    checkFacts(review.body.data.revisions[0]);
    assert.doesNotMatch(JSON.stringify(review.body),/preferredHeight|partnerPreferences|REQUIRED/);
    const decision = await call('/admin/profiles/'+id+'/decision',{...adminProof,method:'POST',
      body:{decision:'CHANGES_REQUESTED',reason:'Please correct the fictional profile headline.',revisionId}});
    assert.equal(decision.status,201,JSON.stringify(decision.body));
    const correction = await call('/profiles/'+id+'/corrections',{...member,method:'POST'});
    assert.equal(correction.status,201,JSON.stringify(correction.body));
    checkFacts(correction.body.data.revision);
    assert.equal(correction.body.data.revision.revisionNumber,2);
    assert.deepEqual((await call(path,member)).body.data.values,height.values);
    const cleared = await draft({religion:null,community:null,motherTongues:null});
    assert.equal(cleared.status,200);
    assert.equal(cleared.body.data.revision.motherTongues,null);
    const published = (await db.query('SELECT id,"publishedRevisionId" FROM profiles WHERE "publishedRevisionId" IS NOT NULL LIMIT 1')).rows[0];
    await db.query(`UPDATE profile_revisions SET "displayName"='Fictional Approved',gender='MAN',"dateOfBirth"='1990-04-12',religion='HINDU',community='NAIR',"familyType"='JOINT',smoking='YES',"motherTongues"='[{"code":"ML"}]' WHERE id=$1`,[published.publishedRevisionId]);
    await db.query(`UPDATE profiles SET visibility='PUBLIC' WHERE id=$1`,[published.id]);
    await db.query(`INSERT INTO member_photos (id,"revisionId",processing,moderation,guest,position) VALUES ($1,$2,'READY','APPROVED',false,0)`,[randomUUID(),published.publishedRevisionId]);
    for (const [route, proof] of [['/profiles/'+published.id+'/public',{}],['/member/profiles/'+published.id+'/summary',member]]) {
      const summary = await call(route,proof);
      assert.equal(summary.status,200,JSON.stringify(summary.body));
      assert.doesNotMatch(JSON.stringify(summary.body),privateFields);
    }

    async function approvedAccount({ gender, dateOfBirth, city, religion }) {
      const proof = await account();
      const userId = (await db.query('SELECT id FROM users WHERE email=$1',[proof.email])).rows[0].id;
      const profileId = (await call('/profiles/me', proof)).body.meta.primaryProfileId;
      const revisionId = (await db.query('SELECT id FROM profile_revisions WHERE "profileId"=$1 ORDER BY "revisionNumber" DESC LIMIT 1',[profileId])).rows[0].id;
      await db.query(`UPDATE profile_revisions SET status='APPROVED', "displayName"='Fictional Match', gender=$2, "dateOfBirth"=$3, city=$4, religion=$5, "reviewedAt"=NOW()-INTERVAL '5 days' WHERE id=$1`,[revisionId,gender,dateOfBirth,city,religion]);
      await db.query(`UPDATE profiles SET status='APPROVED', visibility='REGISTERED_USERS', "publishedRevisionId"=$2 WHERE id=$1`,[profileId,revisionId]);
      return { proof, userId, profileId, revisionId };
    }
    async function savePreferences(profileId, proof, values, modes) {
      const current = await call(`/profiles/${profileId}/partner-preferences`, proof);
      assert.equal(current.status,200,JSON.stringify(current.body));
      return call(`/profiles/${profileId}/partner-preferences`,{...proof,method:'PUT',body:{version:current.body.data.version,values,modes}});
    }
    const recommendationViewer = await approvedAccount({gender:'WOMAN',dateOfBirth:'1990-04-12',city:'Kochi',religion:'HINDU'});
    const recommendationCandidate = await approvedAccount({gender:'MAN',dateOfBirth:'1990-04-12',city:'Kochi',religion:'HINDU'});
    const recommendationCandidateTwo = await approvedAccount({gender:'MAN',dateOfBirth:'1990-04-12',city:'Kochi',religion:'HINDU'});
    const incompleteCandidate = await approvedAccount({gender:'MAN',dateOfBirth:'1994-06-02',city:'Kochi',religion:'HINDU'});
    const viewerPreferences = {age:{min:36,max:36},location:['Kochi']};
    const flexibleModes = {age:'REQUIRED',location:'PREFERRED'};
    assert.equal((await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,viewerPreferences,flexibleModes)).status,200);
    const candidatePreferences = {age:{min:30,max:40}};
    assert.equal((await savePreferences(recommendationCandidate.profileId,recommendationCandidate.proof,candidatePreferences,{age:'PREFERRED'})).status,200);
    assert.equal((await savePreferences(recommendationCandidateTwo.profileId,recommendationCandidateTwo.proof,candidatePreferences,{age:'PREFERRED'})).status,200);
    const recommendationsPath='/member/recommendations';
    const categoryChoice = async (account, lookingFor) => {
      const current=(await call(`/profiles/${account.profileId}/partner-preferences`,account.proof)).body.data;
      return confirm({version:current.version,lookingFor},account.proof,account.profileId);
    };
    await categoryChoice(recommendationViewer,'GROOM');
    await categoryChoice(recommendationCandidate,'BRIDE');
    await categoryChoice(recommendationCandidateTwo,'BRIDE');

    assert.equal((await call(recommendationsPath)).status,401);
    assert.equal((await call(`${recommendationsPath}?page=0`,recommendationViewer.proof)).status,400);
    let recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.equal(recommendations.status,200,JSON.stringify(recommendations.body));
    assert.equal(recommendations.body.meta.totalItems,2);
    assert.ok(!recommendations.body.data.some(item=>item.profile.id===incompleteCandidate.profileId),'published profiles without saved partner preferences are excluded');
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidate.profileId,recommendationCandidateTwo.profileId].sort());
    assert.equal(recommendations.headers.get('cache-control'),'private, no-store');
    let warmSnapshot=(await db.query('SELECT "preferenceVersion","dataGeneration","calculatedAt","expiresAt","results" FROM recommendation_snapshots WHERE "viewerProfileId"=$1',[recommendationViewer.profileId])).rows[0];
    assert.ok(warmSnapshot,'first calculation persists a shared derived result');
    assert.ok(new Date(warmSnapshot.expiresAt)-new Date(warmSnapshot.calculatedAt)<=15*60*1000,'snapshot lifetime is at most 15 minutes');
    const serialized=JSON.stringify(recommendations.body);
    assert.doesNotMatch(serialized,/dateOfBirth|preferredHeight|partnerPreferences|religion|community|motherTongues|heightCm|createdByUserId/);
    assert.deepEqual(recommendations.body.data[0].preferenceAlignment.reasons,['Matches your age preferences','Matches your location preferences']);
    const candidateChoice=(await call(`/profiles/${recommendationCandidate.profileId}/partner-preferences`,recommendationCandidate.proof)).body.data;
    assert.equal((await confirm({version:candidateChoice.version,lookingFor:'GROOM'},recommendationCandidate.proof,recommendationCandidate.profileId)).status,200);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidateTwo.profileId],'incompatible reciprocal category is excluded immediately');
    await categoryChoice(recommendationCandidate,'BRIDE');
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.equal(recommendations.body.meta.totalItems,2);
    warmSnapshot=(await db.query('SELECT "preferenceVersion","dataGeneration","calculatedAt","expiresAt","results" FROM recommendation_snapshots WHERE "viewerProfileId"=$1',[recommendationViewer.profileId])).rows[0];
    const firstPage=await call(`${recommendationsPath}?page=1&pageSize=1`,recommendationViewer.proof);
    const secondPage=await call(`${recommendationsPath}?page=2&pageSize=1`,recommendationViewer.proof);
    const reusedSnapshot=(await db.query('SELECT "calculatedAt" FROM recommendation_snapshots WHERE "viewerProfileId"=$1',[recommendationViewer.profileId])).rows[0];
    assert.equal(new Date(reusedSnapshot.calculatedAt).getTime(),new Date(warmSnapshot.calculatedAt).getTime(),'a warm snapshot is reused');
    assert.equal(firstPage.body.meta.totalPages,2);
    assert.notEqual(firstPage.body.data[0].profile.id,secondPage.body.data[0].profile.id);
    const currentPreferences=(await call(`/profiles/${recommendationViewer.profileId}/partner-preferences`,recommendationViewer.proof)).body.data;
    const concurrentEdits=await Promise.all([
      savePreferences(recommendationViewer.profileId,recommendationViewer.proof,currentPreferences.values,currentPreferences.modes),
      savePreferences(recommendationViewer.profileId,recommendationViewer.proof,currentPreferences.values,currentPreferences.modes),
    ]);
    assert.deepEqual(concurrentEdits.map(({status})=>status).sort(),[200,409],'concurrent settings edits cannot both publish from one version');
    assert.equal((await db.query('SELECT count(*)::int AS count FROM recommendation_snapshots WHERE "viewerProfileId"=$1',[recommendationViewer.profileId])).rows[0].count,0,'the winning concurrent edit invalidates a warm snapshot');
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.equal(recommendations.body.meta.totalItems,2,'the next request calculates from the latest saved version');

    const ownPreview=await call(`/profiles/${recommendationViewer.profileId}/preview`,recommendationViewer.proof);
    assert.equal(ownPreview.status,200);
    assert.equal((await db.query('SELECT count(*)::int AS count FROM profile_views WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$1',[recommendationViewer.profileId])).rows[0].count,0,'owner previews do not count as candidate opens');
    const inaccessible=await approvedAccount({gender:'MAN',dateOfBirth:'1994-06-02',city:'Kochi',religion:'HINDU'});
    await db.query(`UPDATE profiles SET visibility='PRIVATE' WHERE id=$1`,[inaccessible.profileId]);
    assert.equal((await call(`/member/profiles/${inaccessible.profileId}/summary`,recommendationViewer.proof)).status,404);
    assert.equal((await db.query('SELECT count(*)::int AS count FROM profile_views WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$2',[recommendationViewer.profileId,inaccessible.profileId])).rows[0].count,0,'denied opens are not recorded');

    await db.query(`UPDATE profiles SET status='SUSPENDED' WHERE id=$1`,[recommendationCandidate.profileId]);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidateTwo.profileId]);
    await db.query(`UPDATE profiles SET status='APPROVED' WHERE id=$1`,[recommendationCandidate.profileId]);
    await db.query(`UPDATE users SET status='SUSPENDED' WHERE id=$1`,[recommendationCandidate.userId]);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidateTwo.profileId]);
    await db.query(`UPDATE users SET status='ACTIVE' WHERE id=$1`,[recommendationCandidate.userId]);

    const reverseRequired=await savePreferences(recommendationCandidate.profileId,recommendationCandidate.proof,{age:{max:30}},{age:'REQUIRED'});
    assert.equal(reverseRequired.status,200);
    assert.equal((await db.query('SELECT count(*)::int AS count FROM recommendation_snapshots')).rows[0].count,0,'preference writes invalidate warm snapshots immediately');
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidateTwo.profileId]);
    assert.equal((await savePreferences(recommendationCandidate.profileId,recommendationCandidate.proof,candidatePreferences,{age:'PREFERRED'})).status,200);

    const viewerRequired=await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,{age:{min:30,max:35},religionCommunity:{religion:['HINDU']}},{age:'PREFERRED',religionCommunity:'REQUIRED'});
    assert.equal(viewerRequired.status,200);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data,[],'private religion is unavailable and cannot satisfy a Required criterion');
    await db.query(`INSERT INTO profile_section_visibilities(id,"profileId",section,visibility,"updatedAt") VALUES($1,$2,'RELIGION_COMMUNITY','REGISTERED_USERS',NOW())`,[randomUUID(),recommendationCandidate.profileId]);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidate.profileId]);
    assert.doesNotMatch(JSON.stringify(recommendations.body),/HINDU/);
    await savePreferences(recommendationCandidate.profileId,recommendationCandidate.proof,{religionCommunity:{religion:['HINDU']}},{religionCommunity:'REQUIRED'});
    await db.query(`DELETE FROM profile_section_visibilities WHERE "profileId"=$1 AND section='RELIGION_COMMUNITY'`,[recommendationViewer.profileId]);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data,[],'a private viewer fact cannot satisfy the other member\'s Required criterion');
    await db.query(`INSERT INTO profile_section_visibilities(id,"profileId",section,visibility,"updatedAt") VALUES($1,$2,'RELIGION_COMMUNITY','REGISTERED_USERS',NOW())`,[randomUUID(),recommendationViewer.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,1);
    await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,viewerPreferences,flexibleModes);
    await savePreferences(recommendationCandidate.profileId,recommendationCandidate.proof,candidatePreferences,{age:'PREFERRED'});
    await db.query(`UPDATE profile_revisions SET "countryCode"='IN', state='Kerala', city='Kochi' WHERE id IN ($1,$2)`,[recommendationViewer.revisionId,recommendationCandidate.revisionId]);
    await db.query(`UPDATE profile_revisions SET "countryCode"='IN', state='Tamil Nadu', city='Chennai' WHERE id=$1`,[recommendationCandidateTwo.revisionId]);
    const locationRequired=await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,{location:[{countryCode:'IN',state:'Kerala'}]},{location:'REQUIRED'});
    assert.equal(locationRequired.status,200);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.deepEqual(recommendations.body.data.map(item=>item.profile.id),[recommendationCandidate.profileId],'a Required state-level location filters out other states');
    const locationPreferred=await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,{location:[{countryCode:'IN',state:'Kerala'}]},{location:'PREFERRED'});
    assert.equal(locationPreferred.status,200);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.equal(recommendations.body.data.length,2,'a Preferred location keeps candidates in other states eligible');
    assert.ok(recommendations.body.data[0].preferenceAlignment.score>recommendations.body.data[1].preferenceAlignment.score,'a state match ranks above a state mismatch');
    await savePreferences(recommendationViewer.profileId,recommendationViewer.proof,viewerPreferences,flexibleModes);

    await db.query(`INSERT INTO member_photos(id,"revisionId",processing,moderation,guest,position) VALUES($1,$2,'READY','APPROVED',false,0)`,[randomUUID(),recommendationCandidate.revisionId]);
    const candidateSummaryPath=`/member/profiles/${recommendationCandidate.profileId}/summary`;
    let candidateSummary=await call(candidateSummaryPath,recommendationViewer.proof);
    assert.equal(candidateSummary.status,200);
    assert.equal(candidateSummary.body.data.photoIds.length,1);
    await call(candidateSummaryPath,recommendationViewer.proof);
    assert.equal((await db.query('SELECT count(*)::int AS count FROM profile_views WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$2',[recommendationViewer.profileId,recommendationCandidate.profileId])).rows[0].count,1,'repeated opens update one pair history record');
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,1,'authorized detail open suppresses recommendations');
    await db.query(`UPDATE profile_views SET "viewedAt"=NOW()-INTERVAL '30 days' WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$2`,[recommendationViewer.profileId,recommendationCandidate.profileId]);
    recommendations=await call(recommendationsPath,recommendationViewer.proof);
    assert.equal(recommendations.body.data.length,2,'exactly 30 days ends suppression');
    assert.equal((await db.query('SELECT count(*)::int AS count FROM profile_views WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$2',[recommendationViewer.profileId,recommendationCandidate.profileId])).rows[0].count,0,'expired history is deleted');
    await db.query(`INSERT INTO profile_section_visibilities(id,"profileId",section,visibility,"updatedAt") VALUES($1,$2,'PHOTOS','PRIVATE',NOW())`,[randomUUID(),recommendationCandidate.profileId]);
    candidateSummary=await call(candidateSummaryPath,recommendationViewer.proof);
    assert.equal(candidateSummary.status,200);
    assert.equal(candidateSummary.body.data.photoIds,undefined,'revoked photo access is checked on the current summary');
    await db.query(`UPDATE profile_views SET "viewedAt"=NOW()-INTERVAL '30 days' WHERE "viewerProfileId"=$1 AND "subjectProfileId"=$2`,[recommendationViewer.profileId,recommendationCandidate.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,2,'revoking photo access does not disclose a stale photo or remove the still-accessible profile');
    await db.query(`DELETE FROM profile_section_visibilities WHERE "profileId"=$1 AND section='PHOTOS'`,[recommendationCandidate.profileId]);

    await db.query('INSERT INTO shortlists("userId","profileId") VALUES($1,$2)',[recommendationViewer.userId,recommendationCandidateTwo.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,1);
    await db.query('DELETE FROM shortlists WHERE "userId"=$1 AND "profileId"=$2',[recommendationViewer.userId,recommendationCandidateTwo.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,2,'removing the last shortlist exclusion restores the candidate');
    await db.query(`INSERT INTO interests(id,"senderProfileId","recipientProfileId",status,"updatedAt") VALUES($1,$2,$3,'PENDING',NOW())`,[randomUUID(),recommendationCandidate.profileId,recommendationViewer.profileId]);
    await db.query(`INSERT INTO interests(id,"senderProfileId","recipientProfileId",status,"updatedAt") VALUES($1,$2,$3,'ACCEPTED',NOW())`,[randomUUID(),recommendationViewer.profileId,recommendationCandidateTwo.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,0,'pending or accepted interests in either direction are suppressed');
    await db.query('DELETE FROM interests WHERE ("senderProfileId"=$1 AND "recipientProfileId" IN ($2,$3)) OR ("recipientProfileId"=$1 AND "senderProfileId" IN ($2,$3))',[recommendationViewer.profileId,recommendationCandidate.profileId,recommendationCandidateTwo.profileId]);
    assert.equal((await call(recommendationsPath,recommendationViewer.proof)).body.data.length,2);
    assert.equal((await call('/member/profiles/search?category=GROOM',recommendationViewer.proof)).status,200,'manual discovery remains available after recommendation suppression rules');
  } finally {
    child?.kill('SIGTERM');
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE ${name} WITH (FORCE)`);
    await admin.end();
  }
});

async function availablePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  await new Promise((resolve) => server.close(resolve));
  return address.port;
}
