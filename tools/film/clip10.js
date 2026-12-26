// clearance test: is anything between the camera and the mascots, is the camera inside something, how fast does it turn
const {open}=require('./engine');(async()=>{const {browser,page}=await open({w:320,h:180});
await page.evaluate(v=>{window.__VO=v},JSON.parse(require('fs').readFileSync(__dirname+'/../vo/mouth10.json')));await page.evaluate(o => { window.__OLDS = o.s; window.__OLDL = o.L; }, JSON.parse(require('fs').readFileSync(__dirname + '/../aud/keys9.json')));
await page.addScriptTag({path:__dirname+'/director10.js'});await page.evaluate(()=>window.__ready2.then(()=>1));
await page.evaluate(()=>{window.__dir.setup('walk');window.__vt.reseed&&window.__vt.reseed();window.__dir.resetClock();const c=window.__f5.ctx.composer;c.render=()=>{};});
const info=await page.evaluate(()=>{const w=window.__dir.SC.walk;return {dur:w.dur,n:w.WK.filter(k=>k.n).map(k=>k.n+' '+k.t.toFixed(1)).join('  '),L:w.WK.at(-1).s}});console.log(JSON.stringify(info));

const sz=await page.evaluate(()=>{const st=window.__f5,T=st.THREE,Y=st.YB;return {keys:Object.keys(Y).slice(0,60)}});console.log(JSON.stringify(sz));
const N=Math.round(info.dur*30);let out=[];for(let i=0;i<N;i+=5){const r=await page.evaluate(([dt,test])=>{for(let k=0;k<5;k++)window.__vt.step(dt);const st=window.__f5,T=st.THREE,d=window.__dir.SC.walk.dbg;if(!d||!test)return null;
 if(!window.__obj){window.__obj=[];st.W.interior.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh)window.__obj.push(o)});/*WALLS*/window.__walls=st.W.walls.map(m=>{const o=m.clone();o.children.length=0;o.visible=true;m.updateMatrixWorld(true);o.matrixAutoUpdate=false;o.matrixWorld.copy(m.matrixWorld);o.raycast=T.Mesh.prototype.raycast;return o})}
 const vis=o=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true};const ob=window.__obj.filter(vis).concat(window.__walls);const rc=new T.Raycaster();const res=[];
 d.P.forEach((P,j)=>{const y=st.floorY(P[0],P[1]);let worst=9,w=null;for(const [h,R] of [[.35,.24],[.62,.34],[.9,.42]])for(let a=0;a<16;a++){const A=a*Math.PI/8,o=new T.Vector3(P[0],y+h,P[1]);rc.set(o,new T.Vector3(Math.sin(A),0,Math.cos(A)));rc.far=R;const x=rc.intersectObjects(ob,false)[0];if(x&&x.distance/R<worst){worst=x.distance/R;w=[h,+(R-x.distance).toFixed(2),x.point.x.toFixed(1),x.point.y.toFixed(1),x.point.z.toFixed(1),x.instanceId??'']}}if(w)res.push([j?'sai':'yod',...w,P.map(v=>v.toFixed(1)).join(',')])});return res},[1000/30,i>=400]);if(r&&r.length)out.push([(i+5)/30,r]);}
for(const [t,r] of out)console.log(t.toFixed(1),r.map(q=>q.join(' ')).join(' | '));
await browser.close()})().catch(e=>{console.log(e.stack);process.exit(1)})
