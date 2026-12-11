import {useEffect,useRef} from "react";

type V=[number,number,number];
type Props={vista:"Anterior"|"Posterior";alvo:{x:number;y:number}|null};
const mix=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
/** Modelo procedural ilustrativo, sem pretensão de reproduzir anatomia clínica. */
export function PersonagemCorporal({vista,alvo}:Props){
 const canvas=useRef<HTMLCanvasElement>(null);
 const state=useRef({vista,alvo});
 useEffect(()=>{state.current={vista,alvo}},[vista,alvo]);
 useEffect(()=>{
  const el=canvas.current; if(!el)return;
  const ctx=el.getContext("2d");if(!ctx)return;
  let raf=0, disposed=false, last=0;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  let hands:V[]=[[-.72,-.19,.08],[.72,-.19,.08]];
  let angle=0;
  function draw(now:number){
   if(disposed||!el||!ctx)return;
   const dt=last?Math.min(.05,(now-last)/1000):.016;last=now;
   const w=el.width,h=el.height,scale=h/3.8;
   const back=state.current.vista==="Posterior";
   angle+=( (back?Math.PI:0)-angle)*(reduced.matches?1:Math.min(1,dt*10));
   const c=Math.cos(angle),s=Math.sin(angle);
   const rotate=(p:V):V=>[p[0]*c+p[2]*s,p[1],-p[0]*s+p[2]*c];
   const project=(p:V)=>{const q=rotate(p);const k=5/(5-q[2]);return [w/2+q[0]*scale*k,h*.53-q[1]*scale*k,q[2],k] as const};
   const shapes:{depth:number;paint:()=>void}[]=[];
   function ball(p:V,rx:number,ry:number,color:string){
    const [x,y,z,k]=project(p);const a=rx*scale*k,b=ry*scale*k;
    shapes.push({depth:z,paint:()=>{ctx.save();ctx.translate(x,y);ctx.scale(a,b);const g=ctx.createRadialGradient(-.28,-.4,.04,0,0,1);g.addColorStop(0,"#ffffff");g.addColorStop(.22,color);g.addColorStop(1,"#34404b");ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(0,0,1,1,0,0,Math.PI*2);ctx.fill();ctx.restore()}});
   }
   function limb(a:V,b:V,r:number,color:string){
    const A=project(a),B=project(b);const width=r*scale*(A[3]+B[3]);
    shapes.push({depth:(A[2]+B[2])/2,paint:()=>{const dx=B[0]-A[0],dy=B[1]-A[1],len=Math.hypot(dx,dy)||1;const nx=-dy/len*width/2,ny=dx/len*width/2;const g=ctx.createLinearGradient(A[0]-nx,A[1]-ny,A[0]+nx,A[1]+ny);g.addColorStop(0,"#34404b");g.addColorStop(.48,color);g.addColorStop(1,"#a4b4bc");ctx.strokeStyle=g;ctx.lineWidth=width;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(A[0],A[1]);ctx.lineTo(B[0],B[1]);ctx.stroke()}});
   }
   ctx.clearRect(0,0,w,h);
   const skin="#c8a58b",shirt="#0784cc",pants="#526775";
   ball([0,1.34,0],.25,.31,skin);limb([0,1.12,0],[0,.89,0],.12,skin);
   ball([0,.54,0],.46,.55,shirt);ball([0,-.02,0],.33,.26,pants);
   for(const sign of [-1,1]){
    const hip:V=[sign*.19,-.12,0],knee:V=[sign*.23,-.73,.04],ankle:V=[sign*.24,-1.39,0];
    limb(hip,knee,.17,pants);limb(knee,ankle,.12,pants);ball(ankle,.13,.13,pants);ball([sign*.24,-1.49,.1],.15,.095,"#34404b");
   }
   const p=state.current.alvo;
   // A posição no SVG corresponde à vista do observador; inverte ao girar o corpo.
   const target:V=p?[clamp((p.x-100)/75,-1,1)*.72*(back?-1:1),clamp(1.34-(p.y-29)*2.83/300,-1.49,1.34),back?-.24:.29]:[0,0,0];
   const active=p?(target[0]<0?1:0):-1;
   for(let i=0;i<2;i++){
    const sign=i===0?-1:1,shoulder:V=[sign*.43,.88,0],rest:V=[sign*.72,-.19,.08];
    let goal=i===active?target:rest;
    const d=Math.hypot(goal[0]-shoulder[0],goal[1]-shoulder[1],goal[2]-shoulder[2]);
    if(d>1.08)goal=mix(shoulder,goal,1.08/d);
    hands[i]=mix(hands[i],goal,reduced.matches?1:Math.min(1,dt*8));
    const hand=hands[i],delta:V=[hand[0]-shoulder[0],hand[1]-shoulder[1],hand[2]-shoulder[2]];
    const distance=Math.hypot(...delta)||.001,half=Math.min(.54,distance/2),bend=Math.sqrt(Math.max(0,.55*.55-half*half));
    const normal:V=[sign,0,0];const dot=(delta[0]*normal[0])/distance;
    let perp:V=[normal[0]-dot*delta[0]/distance,-dot*delta[1]/distance,-dot*delta[2]/distance];
    let plen=Math.hypot(...perp);if(plen<.01){perp=[0,0,1];plen=1}
    const mid=mix(shoulder,hand,.5),elbow:V=[mid[0]+perp[0]/plen*bend,mid[1]+perp[1]/plen*bend,mid[2]+perp[2]/plen*bend];
    limb(shoulder,elbow,.105,skin);limb(shoulder,mix(shoulder,elbow,.38),.14,shirt);limb(elbow,hand,.085,skin);ball(hand,.105,.12,skin);
   }
   if(p){const [x,y,z]=project(target);shapes.push({depth:z+.02,paint:()=>{ctx.beginPath();ctx.arc(x,y,scale*.095,0,Math.PI*2);ctx.strokeStyle="#dc2626";ctx.lineWidth=3;ctx.stroke()}})}
   shapes.sort((a,b)=>a.depth-b.depth).forEach(o=>o.paint());
   raf=requestAnimationFrame(draw);
  }
  raf=requestAnimationFrame(draw);return()=>{disposed=true;cancelAnimationFrame(raf)};
 },[]);
 return <canvas ref={canvas} width={320} height={440} className="mx-auto h-auto w-full max-w-64" role="img" aria-label={"Personagem esquemático tridimensional, vista "+vista+(alvo?", indicando a região selecionada dentro do alcance do braço":"")}/>;
}
