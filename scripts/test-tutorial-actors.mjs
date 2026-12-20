import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {TUTORIAL_ACTORS} from "../public/character-tutorial-anchors.js";
import {GAMEPLAY_ASSETS} from "../public/gameplay-asset-manifest.js";
import {actorMotionWeights} from "../public/hall-actor.js";

const keys=["orthodox","unorthodox","demonic"].flatMap(path=>["male","female"].map(gender=>path+"-"+gender));
const poses=[["standing",512,768],["seated",576,648]];
const directory="assets/characters/tutorial-2_5d/";
const name=(key,pose)=>key+"-"+pose+".webp";
const read=relative=>readFileSync(new URL("../public/"+relative,import.meta.url));
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");

// Byte identity of the installed v1 plates. The v2 scope intentionally keeps
// all three standing women, while refreshing the men and six meditations.
const versionOne=Object.freeze({
  "demonic-female-seated":"126e2efa2963603a0adf682c9bcdbd93db39e5ee6fa0080c03850fb6c808c0d9",
  "demonic-female-standing":"fa070be19d12b840b0edddbde0e652afdcc0c090047cc7f15e67ea7564a48c7b",
  "demonic-male-seated":"193595f2549c3fc1a5c8f5ef045b36c92a2dff593cda0f59dcab175362a19eee",
  "demonic-male-standing":"083f4b8a419163b9b980e962434ff3b14d8e2d825d8c4c847f4ba06884f7b0e2",
  "orthodox-female-seated":"f4f94fe31010734507c755c0b6c1d26c0ddfaac306ad280d1f3df2cfed9b240a",
  "orthodox-female-standing":"51e3437241c23fa1adc4e1aebb7cf7e3cf122ddeaaaa4e48334644a24ebd1c3c",
  "orthodox-male-seated":"8324a77b5ae2966416d9655dbd7b96df97fd4893abf0f89b3c5b28e466d71530",
  "orthodox-male-standing":"2b8dfcff11266efc7155b4334540658a56731e8b7370fedbc098555ac048c75c",
  "unorthodox-female-seated":"9febbf9720ad5df9e29291b2560518e6f93ab43a49426179ba01408279ee415f",
  "unorthodox-female-standing":"84564f5658fd9c07092e6cfea730c311c58072a13765f43e70cdd3a25978dc16",
  "unorthodox-male-seated":"9e1be4ae8248e0d0841a8d6d9aa3da8a8f83ff424ed934e66c6b370e4e05df24",
  "unorthodox-male-standing":"8659944b3cc828e7fa89d48507f1657d2d626a523a591fdb807c9915adc160a6"
});


function alphaDimensions(buf){
  assert.equal(buf.toString("ascii",0,4),"RIFF");
  assert.equal(buf.toString("ascii",8,12),"WEBP");
  for(let i=12;i+8<=buf.length;){
    const tag=buf.toString("ascii",i,i+4), n=buf.readUInt32LE(i+4), p=i+8;
    assert.ok(p+n<=buf.length,"truncated WebP chunk");
    if(tag==="VP8X") return [buf.readUIntLE(p+4,3)+1,buf.readUIntLE(p+7,3)+1,Boolean(buf[p]&16)];
    if(tag==="VP8L") {
      assert.equal(buf[p],0x2f);
      const fields=buf.readUInt32LE(p+1);
      return [(fields&0x3fff)+1,((fields>>>14)&0x3fff)+1,Boolean(fields&0x10000000)];
    }
    i=p+n+(n&1);
  }
  throw new Error("Expected a transparent WebP bitstream");
}

test("the startup manifest has one URL per fresh art, never eager legacy actor loads",()=>{
  const urls=GAMEPLAY_ASSETS.common.image;
  const app=read("app.js").toString(), html=read("index.html").toString();
  assert.match(app,/character-tutorial-anchors\.js\?v=tutorial-2d-2/);
  assert.match(app,/gameplay-asset-manifest\.js\?v=boot-tutorial-2d-2/);
  assert.match(html,/app\.js\?v=[^"]*tutorial-2d-2/);
  const expected=keys.flatMap(key=>poses.map(([pose])=>"./"+directory+name(key,pose)+"?v=tutorial-2d-2")).sort();
  assert.deepEqual(urls.filter(url=>url.includes(directory)).sort(),expected);
  assert.ok(!urls.some(url=>/\/assets\/(?:gemini\/ink-characters(?:-recast)?|cultivators|rework\/characters)\//.test(url)));
});

test("the 12 native alpha paintings are distinct from each other and the previous source art",()=>{
  const unique=new Set(), previous=new Set();
  for(const key of keys) for(const [pose] of poses){
    const seated=pose==="seated";
    previous.add(hash(read("assets/gemini/ink-characters-recast/"+name(key,pose))));
    previous.add(hash(read("assets/gemini/ink-characters/"+key+(seated?"-sit":"-stand")+".webp")));
    previous.add(hash(read(seated?"assets/rework/characters/"+key+"-sit.webp":"assets/cultivators/"+key+".webp")));
  }
  for(const key of keys) for(const [pose,w,h] of poses){
    const path=directory+name(key,pose), bytes=read(path), sig=hash(bytes);
    assert.deepEqual(alphaDimensions(bytes),[w,h,true],path);
    assert.ok(!unique.has(sig),path+" is a duplicate");
    assert.ok(!previous.has(sig),path+" is a recycled painting");
    unique.add(sig);
  }
});

test("refresh exactly nine plates, retaining all standing women byte for byte",()=>{
  const oldBytes=new Set(Object.values(versionOne));
  for(const key of keys) for(const [pose] of poses){
    const id=key+"-"+pose, sig=hash(read(directory+name(key,pose)));
    if(key.endsWith("-female")&&pose==="standing"){
      assert.equal(sig,versionOne[id],id+" must stay byte-identical");
      assert.deepEqual(TUTORIAL_ACTORS[key].standing.waist,[256,484],id+" pinned registration changed");
    }else{
      assert.ok(!oldBytes.has(sig),id+" is an earlier plate");
    }
  }
});

test("new Dantian coordinates and the floor support stay valid and pinned",()=>{
  assert.deepEqual(Object.keys(TUTORIAL_ACTORS).sort(),keys.slice().sort());
  for(const key of keys){
    const record=TUTORIAL_ACTORS[key];
    const [x,y]=record.seated.waist, [hem,left,right]=record.seated.contact;
    assert.ok(0<x&&x<576 && 0<y&&y<hem && y<648,key);
    assert.ok(0<=left&&left<right&&right<576 && .91*648<=hem&&hem<648,key);
    for(const dx of [-.03,0,.03]) for(const dy of [-.03,0,.03]){
      assert.deepEqual(actorMotionWeights(x/576+dx,y/648+dy,x/576,y/648,true),[0,0,0],key+" waist moved");
    }
    for(const u of [.15,.35,.50,.75,.85]) assert.deepEqual(actorMotionWeights(u,hem/648,x/576,y/648,true),[0,0,0],key+" hem moved");
    if(record.standing?.waist){
      const [a,b]=record.standing.waist;
      assert.ok(0<a&&a<512 && 0<b&&b<768,key);
    }
  }
});
