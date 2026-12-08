// 第7课时仪器演示。前 3 台是二维俯视原理图，后 3 台为可拖动的三维装置。
(() => {
  'use strict';
  const TAU=Math.PI*2;
  const C={ ink:'#163250', navy:'#264967', metal:'#607f99', pale:'#9bb3c8', dark:'#304c63',
    copper:'#c4834c', gold:'#e4ad65', field:'#754bb1', electric:'#007c72',
    blue:'#175ab3', red:'#be3e3b', green:'#177653', amber:'#ca7627' };
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length;
  const sequence=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const v3=(x,y,z=0)=>[x,y,z];
  const circle=(r,z,n=48)=>sequence(n+1,i=>[r*Math.cos(TAU*i/n),r*Math.sin(TAU*i/n),z]);
  const arc=(cx,cy,r,a,b,z=0,n=58)=>sequence(n+1,i=>{
    const t=a+(b-a)*i/n;
    return [cx+r*Math.cos(t),cy+r*Math.sin(t),z];
  });
  const along=(p,q,f)=>p.map((v,i)=>v+(q[i]-v)*f);
  const solid=(color,alpha=1)=>({color,alpha});
  const steel=solid(C.metal), alloy=solid(C.pale), copper=solid(C.copper);
  const glass=solid('#59a6c2',.14);

  function color(hex,light) {
    const v=parseInt(hex.slice(1),16);
    const a=[(v>>16)&255,(v>>8)&255,v&255];
    return 'rgb('+a.map(x=>Math.round(light>1 ? x+(255-x)*(light-1) : x*light)).join(',')+')';
  }

  function renderer(canvas, ctx, view, scale, lift, flat) {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const cx=width*.50, cy=height*.51+lift, unit=Math.min(width/9.45,height/6.30)*scale;
    const sy=Math.sin(view.yaw),cyaw=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
    function rotate(p) {
      if(flat)return [p[0],p[1],0];
      const x=p[0]*cyaw-p[2]*sy, z=p[0]*sy+p[2]*cyaw;
      return [x,p[1]*cp-z*sp,p[1]*sp+z*cp];
    }
    function project(p){
      const [x,y,z]=rotate(p);
      const k=14/(14-z);
      return [cx+x*unit*k,cy-y*unit*k,z,k];
    }
    const faces=[], outlines=[];
    function face(p,m){faces.push([p,m]);}
    function edge(points,ink,w){outlines.push([points,ink,w]);}
    function box(x0,x1,y0,y1,z0,z1,m){
      const a=[v3(x0,y0,z0),v3(x1,y0,z0),v3(x1,y1,z0),v3(x0,y1,z0)];
      const b=a.map(p=>[p[0],p[1],z1]);
      face([...a].reverse(),m);face(b,m);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([a[i],a[j],b[j],b[i]],m);
      }
    }
    function prism(outline,z0,z1,m){
      const a=outline.map(p=>[p[0],p[1],z0]), b=outline.map(p=>[p[0],p[1],z1]);
      face([...a].reverse(),m);face(b,m);
      for(let i=0;i<a.length;i++){const j=(i+1)%a.length;face([a[i],a[j],b[j],b[i]],m);}
    }
    function tube(x0,x1,r0,r1,m){
      const ring=(x,r)=>sequence(24,i=>[x,r*Math.cos(TAU*i/24),r*Math.sin(TAU*i/24)]);
      const a=ring(x0,r1),b=ring(x1,r1);
      const a2=r0?ring(x0,r0):null,b2=r0?ring(x1,r0):null;
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        face([a[i],a[j],b[j],b[i]],m);
        if(r0){
          face([a[i],a2[i],a2[j],a[j]],m);
          face([b[i],b[j],b2[j],b2[i]],m);
          if(m.alpha<.4)face([a2[i],b2[i],b2[j],a2[j]],m);
        }
      }
      if(!r0){face(a,m);face([...b].reverse(),m);}
    }
    function path(p,close=false){
      ctx.beginPath();ctx.moveTo(p[0][0],p[0][1]);
      for(let i=1;i<p.length;i++)ctx.lineTo(p[i][0],p[i][1]);
      if(close)ctx.closePath();
    }
    function render(){
      const polys=faces.map(([p,m])=>{
        const a=p.map(project);
        const u=rotate(p[1].map((x,i)=>x-p[0][i]));
        const v=rotate(p[2].map((x,i)=>x-p[0][i]));
        const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const d=Math.hypot(...n)||1;
        return {a,m,z:mean(a.map(p=>p[2])),light:.85+.31*Math.abs((-.35*n[0]+.63*n[1]+.68*n[2])/d)};
      }).sort((a,b)=>a.z-b.z);
      ctx.save();ctx.lineJoin='round';
      for(const p of polys){
        path(p.a,true);
        ctx.globalAlpha=p.m.alpha; ctx.fillStyle=color(p.m.color,p.light); ctx.fill();
      }
      ctx.restore();faces.length=0;
      for(const [p,ink,w] of outlines)line(p,ink,w);
      outlines.length=0;
    }
    function line(points,ink=C.navy,w=2,dash=null){
      if(points.length<2)return;
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=w;
      ctx.strokeStyle=ink;if(dash)ctx.setLineDash(dash);
      path(points.map(project));ctx.stroke();ctx.restore();
    }
    function label(pos,t,ink=C.ink,dx=0,dy=0,size=31){
      const p=project(pos);
      ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
      ctx.lineJoin='round';ctx.strokeStyle='rgba(250,252,255,.96)';ctx.lineWidth=6;ctx.strokeText(t,p[0]+dx,p[1]+dy);
      ctx.fillStyle=ink;ctx.fillText(t,p[0]+dx,p[1]+dy);ctx.restore();
    }
    function arrow(p,q,ink=C.blue,text='',dx=0,dy=0,w=3.1){
      const a=project(p),b=project(q);
      const x=b[0]-a[0],y=b[1]-a[1],len=Math.hypot(x,y);
      if(len<4)return;
      const ux=x/len,uy=y/len,h=clamp(len*.35,7,15);
      ctx.save();ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineCap='round';ctx.lineWidth=w;
      path([a,[b[0]-ux*h*.65,b[1]-uy*h*.65]]);ctx.stroke();
      path([b,[b[0]-ux*h-uy*h*.42,b[1]-uy*h+ux*h*.42],[b[0]-ux*h+uy*h*.42,b[1]-uy*h-ux*h*.42]],true);ctx.fill();ctx.restore();
      if(text)label(q,text,ink,dx,dy);
    }
    function vector(p,q,ink,text,dx,dy,w){
      const a=project(p),b=project(q);
      if(Math.hypot(a[0]-b[0],a[1]-b[1])>16){
        arrow(p,q,ink,text,dx,dy,w);
        return;
      }
      label(p,(b[2]>a[2]?'⊙ ':'⊗ ')+text,ink,dx,dy,28);
    }
    function particle(pos,ink,sign=''){
      const p=project(pos), r=(sign?12:9)*p[3];
      ctx.save();ctx.shadowColor=ink;ctx.shadowBlur=12;
      ctx.beginPath();ctx.arc(p[0],p[1],r+2,0,TAU);ctx.fillStyle='#fff';ctx.fill();
      ctx.shadowBlur=0;ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);ctx.fillStyle=ink;ctx.fill();
      if(sign){
        ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='700 '+Math.round(r*1.7)+'px "Segoe UI",sans-serif';ctx.fillText(sign,p[0],p[1]-.6);
      }
      ctx.restore();
    }
    function dot(pos,ink,r){
      const p=project(pos);
      ctx.save();ctx.beginPath();ctx.arc(p[0],p[1],r,0,TAU);
      ctx.fillStyle=ink;ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();ctx.fill();ctx.restore();
    }
    function trail(points,t,ink=C.amber,hold=true){
      const u=clamp(t,0,1)*(points.length-1), i=Math.floor(u);
      const p=i===points.length-1?points[i]:along(points[i],points[i+1],u-i);
      if(i>0)line(points.slice(0,i+1).concat([p]),ink,4.1);
      if(t<1||hold)particle(p,ink);
      return p;
    }
    function grid(y=-1.87){
      for(let k=-4;k<=4;k++){
        line([[k,y,-2.2],[k,y,2.2]],'#dce8f1',1);
      }
      for(let k=-2;k<=2;k++)line([[-4,y,k],[4,y,k]],'#dce8f1',1);
    }
    function wire(p,ink=C.dark,w=3){line(p,ink,w);}
    return {face,edge,box,prism,tube,render,line,label,arrow,vector,particle,dot,trail,grid,wire};
  }

  function wirePoint(points, phase) {
    const lengths=points.slice(1).map((p,i)=>Math.hypot(...p.map((x,k)=>x-points[i][k])));
    let distance=(phase%1)*lengths.reduce((sum,length)=>sum+length,0);
    let segment=0;
    while(segment<lengths.length-1 && distance>lengths[segment]){
      distance-=lengths[segment];
      segment++;
    }
    return along(points[segment],points[segment+1],distance/lengths[segment]);
  }

  function selectorRoute(speed) {
    const points=[[-3.58,0,0],[-2.55,0,0]], velocities=[[speed,0],[speed,0]];
    let x=-2.55,y=0,vx=speed,vy=0, result='通过小孔';
    function sample(x,y){
      points.push([x,y,0]);
      velocities.push([vx,vy]);
    }
    for(let i=0;i<800;i++){
      // 课堂示意采用等比例无量纲坐标，1 对应 E/B。沿二维平面逐小步推进。
      vx-=.84*vy*.016;
      vy+=.84*(vx-1)*.016;
      const xx=x+.016*vx, yy=y+.016*vy;
      if(Math.abs(yy)>=.81){
        const edge=.81*Math.sign(yy), k=(edge-y)/(yy-y);
        sample(x+k*(xx-x),edge);
        result=yy>0?'撞到上板':'撞到下板';
        break;
      }
      if(xx>=2.45){
        const k=(2.45-x)/(xx-x), ey=y+k*(yy-y);
        sample(2.45,ey);
        if(Math.abs(ey)<.15)sample(3.55,ey);
        else result='偏离出口';
        break;
      }
      x=xx;y=yy;sample(x,y);
    }
    // 路径按等时间步采样。入口和出口补点，让粒子在各段都平顺运动。
    const middle=points.slice(1,-1), last=points[points.length-1];
    const lead=sequence(20,i=>along(points[0],points[1],i/20));
    const tail=last[0]>3?sequence(18,i=>along(points[points.length-2],last,(i+1)/18)):[last];
    const sampledVelocities=sequence(lead.length,()=>velocities[0])
      .concat(velocities.slice(1,-1),sequence(tail.length,()=>velocities[velocities.length-1]));
    return {points:lead.concat(middle,tail),velocities:sampledVelocities,result};
  }
  const selectorPaths=[.57,1,1.72].map(selectorRoute);

  function planeRect(g,x0,x1,y0,y1,fill,outline){
    const points=[[x0,y0],[x1,y0],[x1,y1],[x0,y1],[x0,y0]];
    g.face(points,solid(fill));
    g.edge(points,outline,2.1);
  }
  function fieldPlane(g,xs,ys,outwards,inside=()=>true){
    for(const x of xs)for(const y of ys) {
      if(!inside(x,y))continue;
      if(outwards){
        g.label([x,y],'·',C.field,0,0,29);
      }else{
        g.line([[x-.052,y-.052],[x+.052,y+.052]],C.field,2);
        g.line([[x+.052,y-.052],[x-.052,y+.052]],C.field,2);
      }
    }
  }
  const cyclotronPaths=(()=>{
    const result=[];
    let y=-.22, earlier=null;
    for(let n=1;n<=17;n++){
      const side=n%2?1:-1,r=.66*Math.sqrt(n), cy=y+side*r, p=side*.12;
      const curve=arc(p,cy,r,-side*Math.PI/2,-side*Math.PI/2+Math.PI,0,64);
      const crossed=curve.findIndex(v=>Math.hypot(v[0]-p,v[1])>=2.6);
      if(earlier)curve[0]=earlier;
      result.push(crossed>1?curve.slice(0,crossed+1):curve);
      if(crossed>1)break;
      earlier=curve[curve.length-1];
      y=cy+side*r;
    }
    return result;
  })();

  const instruments={
    selector:{flat:true,pose:[0,0],scale:1.04,lift:-14,buttons:[['慢于 E/B',0],['等于 E/B',1],['快于 E/B',2]],mode:1,
      draw(g,level,s){
        planeRect(g,-2.55,2.47,-.82,.82,'#e7f1fc','#adc9e3');
        planeRect(g,-2.60,2.60,.82,1.03,'#bc804c',C.dark);
        planeRect(g,-2.60,2.60,-1.03,-.82,'#aabecf',C.dark);
        planeRect(g,-3.72,-2.95,-.26,.26,'#6e91aa',C.dark);
        planeRect(g,-2.95,-2.73,-.13,.13,'#ce9b59',C.dark);
        planeRect(g,2.48,2.69,.13,.80,'#8cacc3',C.dark);
        planeRect(g,2.48,2.69,-.80,-.13,'#8cacc3',C.dark);
        g.render();
        g.label([-3.38,-.54],'粒子源',C.ink,0,0,28);
        g.label([2.67,-1.35],'出口 S',C.ink,0,0,29);
        g.label([-2.16,1.32],'+',C.red,0,0,34);
        g.label([-2.16,-1.32],'−',C.blue,0,0,34);
        g.line([[-2.55,0],[3.61,0]],'#a2b6c9',1.7,[7,6]);
        if(level>=1){
          for(const x of [-2.05,-.93,.24,1.50])g.arrow([x,.67],[x,-.65],C.electric,'',0,0,2.4);
          g.label([-1.58,1.30],'E ↓',C.electric,0,0,29);
        }
        if(level>=2){
          fieldPlane(g,[-1.56,-.47,.66,1.88],[-.46,.46],false);
          g.label([1.68,1.29],'B 向里',C.field,0,0,28);
        }
        if(level>=3){
          const route=selectorPaths[s.mode], progress=s.time%4.0/2.9;
          const p=g.trail(route.points,progress);
          if(Math.abs(p[0])<2.1 && Math.abs(p[1])<.57){
            const index=Math.floor(clamp(progress,0,1)*(route.points.length-1));
            const [vx,vy]=route.velocities[index];
            g.arrow(p,[p[0],p[1]-.42],C.red,'Fₑ',19,9,3.3);
            g.arrow(p,[p[0]-.42*vy,p[1]+.42*vx],C.green,'Fᵦ',20,-10,3.3);
          }
          return route.result;
        }
        return '';
      }},
    mass:{flat:true,pose:[0,0],scale:1.07,lift:8,buttons:[['较小 m/q',0],['较大 m/q',1]],mode:0,
      draw(g,level,s){
        const x=1.74,y=.60,r=s.mode===0?.98:1.94;
        planeRect(g,-2.82,2.55,-1.72,y,'#e6f2fc','#a6c3dc');
        planeRect(g,x-.42,x+.42,1.94,2.44,'#8dabc4',C.dark);
        for(const y0 of [1.67,1.04]){
          planeRect(g,x-.59,x-.12,y0,y0+.10,'#be8755',C.dark);
          planeRect(g,x+.12,x+.59,y0,y0+.10,'#be8755',C.dark);
        }
        planeRect(g,-2.67,x-.13,y-.015,y+.13,'#7f9ab3',C.dark);
        g.render();
        g.label([x,2.15],'离子源','#0e2e4c',-4,0,26);
        g.label([x,y],'S',C.ink,24,-20,28);
        g.label([-2.46,y],'底片',C.ink,-2,35,28);
        if(level>=1){
          g.arrow([x,1.66],[x,.83],C.blue);
          g.label([x+.58,1.37],'U',C.electric,0,0,29);
        }
        if(level>=2){
          fieldPlane(g,[-2.19,-1.40,-.58,.25,1.1,1.96],[-1.36,-.72,-.18],true);
          g.label([2.0,-1.27],'B 向外',C.field,0,0,27);
          const flight=sequence(28,i=>[x,2.02-(2.02-y)*(i/27)**2,0]);
          const trace=arc(x-r,y,r,0,-Math.PI,0,65);
          g.trail(flight.concat(trace),s.time%4.0/3.1,C.amber);
        }
        if(level>=3){
          for(const [rr,name,ink] of [[.98,'P',C.blue],[1.94,'Q',C.green]]){
            g.particle([x-2*rr,y],ink);
            g.label([x-2*rr,y],name,ink,0,-36,28);
          }
          g.line([[x,y+.58],[x-2*r,y+.58]],C.navy,2,[5,5]);
          g.line([[x,y+.52],[x,y+.65]],C.navy,2);
          g.line([[x-2*r,y+.52],[x-2*r,y+.65]],C.navy,2);
          g.label([x-r,y+.78],'x = 2r',C.navy,0,0,27);
        }
        return level>=2 ? (s.mode===0?'较小 m/q  →  落点 P':'较大 m/q  →  落点 Q') : '';
      }},
    cyclo:{flat:true,pose:[0,0],scale:1.05,lift:-3,buttons:[['重放',0]],mode:0,
      draw(g,level,s){
        const R=2.60,gap=.12;
        for(const [side,a,b,fill] of [[1,-Math.PI/2,Math.PI/2,'#f6e8d2'],[-1,Math.PI/2,3*Math.PI/2,'#d8e8f6']]){
          const outline=arc(side*gap,0,R,a,b);
          g.face(outline,solid(fill));
          g.edge(outline,C.dark,3);
          g.edge([[side*gap,-R],[side*gap,R]],C.dark,3);
        }
        g.render();
        g.label([-1.69,1.58],'D₁',C.ink,-12,-3,31);
        g.label([1.69,1.58],'D₂',C.ink,12,-3,31);
        g.label([0,-2.65],'狭缝',C.ink,0,18,28);
        if(level>=1){
          const xs=[-2.1,-1.45,-.77,.77,1.45,2.1], ys=[-1.7,-.96,-.22,.56,1.32];
          fieldPlane(g,xs,ys,false,(x,y)=>Math.hypot(x,y)<2.43);
          g.label([2.56,-1.97],'B 向里',C.field,25,5,28);
        }
        if(level>=2){
          const paths=cyclotronPaths, count=level===2?2:paths.length;
          const phaseTime=.46, u=Math.min(count-.0001,(s.time%(count*phaseTime+1))/phaseTime);
          const k=Math.floor(u);
          for(let i=0;i<k;i++)g.line(paths[i],'#99663b',2.3);
          const segment=paths[k], inGap=u-k<.12;
          const fraction=clamp((u-k-.12)/.88,0,1);
          g.trail(segment,fraction,C.amber);
          const dir=k%2?-1:1, y=segment[0][1];
          g.arrow([-.26*dir,y],[.26*dir,y],C.electric,'E',dir*24,18,inGap?4.7:2.3);
          g.label([-.52*dir,-1.97],'+',C.red,0,0,29);
          g.label([.52*dir,-1.97],'−',C.blue,0,0,29);
          if(level>=4 && u>count-.02){
            const p=segment[segment.length-1], q=segment[segment.length-2];
            const l=Math.hypot(p[0]-q[0],p[1]-q[1]);
            g.arrow(p,[p[0]+.58*(p[0]-q[0])/l,p[1]+.58*(p[1]-q[1])/l],C.blue,'引出',18,11);
          }
          return '狭缝第 '+(k+1)+' 次加速';
        }
        return '';
      }},

    mhd:{pose:[-.42,.32],scale:1.04,lift:9,buttons:[['断开负载',0],['接通负载',1]],mode:0,
      draw(g,level,s){
        const top=solid('#dca461'), bottom=solid('#a96a45');
        g.grid(-1.49);
        for(const z of [-.84,.84])g.box(-2.51,2.49,-.72,.72,z-.05,z+.05,glass);
        g.box(-2.31,2.28,.69,.79,-.87,.87,top);
        g.box(-2.31,2.28,-.79,-.69,-.87,.87,bottom);
        for(const x of [-2.63,2.39]){
          for(const y of [-.76,.76])g.box(x,x+.16,y-.15,y+.15,-1.04,1.04,steel);
          for(const z of [-.94,.94])g.box(x,x+.16,-.73,.73,z-.10,z+.10,steel);
        }
        g.box(2.90,3.51,.84,1.44,.08,.34,steel);
        g.box(2.96,3.45,.89,1.38,.34,.41,solid('#e1ad6f'));
        g.render();
        const start=[1.12,.79,.25], high=[1.12,1.97,.25], corner=[3.21,1.97,.25];
        const rTop=[3.21,1.44,.25], rBase=[3.21,.84,.25], swTop=[3.21,.35,.25];
        const swBase=[3.21,-.32,.25], low=[3.21,-.99,.25], turn=[1.12,-.99,.25], end=[1.12,-.79,.25];
        g.wire([start,high,corner,rTop]);g.wire([rBase,swTop]);g.wire([swBase,low,turn,end]);
        g.wire([swTop,s.mode?swBase:[3.57,-.18,.25]],C.dark,3.6);
        g.dot(swTop,C.dark,4);g.dot(swBase,C.dark,4);
        g.label([3.21,1.14,.44],'R',C.ink,0,0,24);
        g.label([-.56,.87,.93],'B 板',C.ink,0,-15,29);
        g.label([-.56,-.88,.93],'A 板',C.ink,0,14,29);
        if(level>=1){
          g.arrow([-3.72,0,.07],[-2.67,0,.07],C.blue,'v',-17,-20,4);
          g.vector([-1.49,-1.47,.69],[-1.49,-1.47,-.98],C.field,'B',-14,9,3.6);
          for(let i=0;i<8;i++){
            const f=(s.time*.34+i*.127)%1, sign=i%2?1:-1;
            const spread=level>=2 ? sign*.57*(1-Math.exp(-4.8*f)) : 0;
            g.particle([-2.48+4.76*f,spread,(i%3-1)*.15],sign>0?C.red:C.blue,sign>0?'+':'−');
          }
        }
        if(level>=2){
          g.label([.42,.87,.91],'+',C.red,0,-19,32);
          g.label([.42,-.89,.91],'−',C.blue,0,16,32);
        }
        if(level>=3)g.arrow([-.83,.48,.85],[-.83,-.49,.85],C.electric,'E',-22,-3,3.5);
        if(level>=4 && s.mode){
          g.arrow(high,corner,C.red,'I',-24,-14);
          g.arrow(low,turn,C.red);
          const circuit=[start,high,corner,rTop,rBase,swTop,swBase,low,turn,end];
          for(let i=0;i<9;i++)g.dot(wirePoint(circuit,s.time*.55+i/9),C.red,4.4);
        }
        return level>=2 ? (s.mode?'B 板高电势 · 外电路从 B 经负载流向 A':'B 板高电势 · 开路时外电路无电流') : '';
      }},
    flow:{pose:[-.43,.27],scale:1.04,lift:8,buttons:[['翻转磁场',0]],mode:1,
      action(s){s.mode*=-1;},
      draw(g,level,s,view){
        const endView=Math.abs(Math.cos(view.yaw))<.30;
        const meter=[3.47,1.72,.66];
        g.grid(-1.65);
        g.tube(-2.54,2.54,.69,.84,glass);
        for(const x of [-2.57,2.57]){
          g.tube(x-.13,x+.13,.70,1.04,steel);
          g.tube(x-.035,x+.035,1.025,1.083,alloy);
        }
        for(const y of [-1.14,1.14]){
          g.box(-1.00,1.00,y-.19,y+.19,-.66,.66,steel);
          g.box(-.91,.91,y-.20,y+.20,-.68,.68,solid('#9c6242'));
          for(let i=0;i<8;i++){
            const x=-.87+i*.235;
            g.box(x,x+.10,y-.213,y+.213,-.704,.704,copper);
          }
        }
        for(const z of [-1,1]){
          g.box(-.18,.18,-.17,.17,Math.min(z*.66,z*1.05),Math.max(z*.66,z*1.05),solid('#b87949'));
          g.box(-.12,.12,-.11,.11,Math.min(z*1.05,z*1.16),Math.max(z*1.05,z*1.16),solid('#efc17b'));
        }
        if(level>=2 && !endView){
          g.box(3.05,3.89,1.39,2.03,.35,.67,steel);
          g.box(3.13,3.81,1.46,1.96,.67,.72,solid('#dbefea'));
        }
        g.render();
        g.label([-.25,1.39,.71],'励磁线圈',C.ink,0,-15,27);
        const a=s.mode>0?C.red:C.blue, b=s.mode>0?C.blue:C.red;
        g.label([.03,0,1.16],level<2?'a':(s.mode>0?'a +':'a −'),level<2?C.ink:a,-13,31,32);
        g.label([.03,0,-1.16],level<2?'b':(s.mode>0?'b −':'b +'),level<2?C.ink:b,15,-19,32);
        if(level>=1){
          g.arrow([-.59,-.81*s.mode,-.06],[-.59,.82*s.mode,-.06],C.field,'B',-16,s.mode>0?4:-3,4);
          if(endView)g.vector([-1.67,.25,1.66],[-.75,.25,1.66],C.blue,'v',-11,-14,4);
          else g.arrow([-3.71,0,.04],[-2.79,0,.04],C.blue,'v',-16,-18,4);
          for(let i=0;i<7;i++){
            const f=(s.time*.34+i*.143)%1,sign=i%2?1:-1;
            const spread=level>=2?sign*s.mode*.54*(1-Math.exp(-5*f)):0;
            g.particle([-2.44+4.88*f,(i%3-1)*.095,spread],sign>0?C.red:C.blue,sign>0?'+':'−');
          }
        }
        if(level>=2 && !endView){
          g.wire([[0,0,-1.16],[0,.43,-1.54],[2.75,.43,-1.54],[3.75,1.43,.37]],b,2.3);
          g.wire([[0,0,1.16],[0,-.47,1.36],[2.74,-.47,1.36],[3.17,1.43,.54]],a,2.5);
          g.label(meter,s.mode>0?'+U':'−U',a,0,0,25);
        }
        if(level>=3){
          const x=endView?.50:1.04;
          g.line([[x,-.33,-.72],[x,-.33,.72]],C.navy,2.5,[6,5]);
          g.label([x,-.34,0],'d',C.ink,8,15,28);
        }
        return level>=2 ? (s.mode>0?'a 高电势 · b 低电势 · Uₐᵦ > 0':'a 低电势 · b 高电势 · Uₐᵦ < 0') : '';
      }},
    hall:{pose:[-.35,.37],scale:1.06,lift:3,buttons:[['负载流子',-1],['正载流子',1]],mode:-1,
      draw(g,level,s){
        const contactTop=[0,.92,.34], contactBase=[0,-.92,.34];
        g.grid(-1.66);
        g.box(-2.45,2.45,-.81,.81,-.26,.27,solid('#82b5ac'));
        g.box(-2.57,-2.32,-.86,.86,-.31,.32,copper);
        g.box(2.32,2.57,-.86,.86,-.31,.32,copper);
        g.box(-3.49,-2.54,-.12,.12,-.12,.12,steel);
        g.box(2.54,3.45,-.12,.12,-.12,.12,steel);
        for(const y of [-.86,.86])g.box(-.51,.51,y-.085,y+.085,-.32,.36,copper);
        if(level>=3){
          g.box(2.97,3.81,-1.82,-1.22,.25,.55,steel);
          g.box(3.04,3.74,-1.75,-1.29,.55,.60,solid('#d3e9e4'));
        }
        g.render();
        const polarity=s.mode>0;
        const carrier=polarity?C.red:C.blue, other=polarity?C.blue:C.red;
        g.label([-2.56,.69,.35],'A',C.ink,-15,-10,30);
        g.label([2.56,.69,.35],'F',C.ink,13,-9,30);
        g.label(contactTop,'D',C.ink,-17,-19,32);
        g.label(contactBase,'C',C.ink,-17,21,32);
        g.arrow([-3.63,.07,.48],[-2.70,.07,.48],C.red,'I',-19,-20,4.2);
        g.arrow([2.70,.07,.48],[3.54,.07,.48],C.red);
        g.vector([1.65,1.55,.86],[1.65,1.55,-1.07],C.field,'B',19,-6,3.8);
        if(level>=1){
          const steady=level>=3 ? clamp((s.time-1.55)/.9,0,1) : 0;
          for(let i=0;i<6;i++){
            const f=(s.time*.36+i*.173)%1;
            const deflection=level>=2?(.46*(1-Math.exp(-4*f)))*(1-steady)+.10*steady:0;
            const yy=(i%3-1)*.102+deflection;
            g.particle([s.mode*(-2.17+4.34*f),yy,.33],carrier,polarity?'+':'−');
          }
          g.arrow([-.70*s.mode,-.53,.51],[.69*s.mode,-.53,.51],C.blue,'v',19*s.mode,15,3.6);
        }
        if(level>=2){
          for(const x of [-1.86,-1.30,1.31,1.86]){
            g.label([x,.77,.36],polarity?'+':'−',carrier,0,-4,26);
            g.label([x,-.77,.36],polarity?'−':'+',other,0,2,26);
          }
          g.label(contactTop,polarity?'+':'−',carrier,16,-20,28);
          g.label(contactBase,polarity?'−':'+',other,15,19,28);
          const p=[-1.27,-.04,.63];
          g.arrow(p,[-1.27,.59,.63],C.green,'Fᵦ',-20,-6,3.9);
          if(level>=3)g.arrow(p,[-1.27,-.67,.63],C.amber,'Fₑ',-24,-1,3.9);
        }
        if(level>=3){
          g.wire([contactTop,[.08,1.23,.40],[3.88,1.23,.40],[3.88,-1.43,.44],[3.81,-1.43,.44]],carrier,2.4);
          g.wire([contactBase,[.10,-1.57,.39],[2.97,-1.57,.43]],other,2.4);
          g.label([3.39,-1.53,.61],polarity?'+U':'−U',carrier,0,0,24);
          g.arrow([1.07,.50*s.mode,.52],[1.07,-.47*s.mode,.52],C.electric,'Eₕ',24,-1,3.3);
        }
        if(level<1)return '';
        if(level===1)return polarity?'正载流子漂移与电流同向':'电子漂移与电流反向';
        return polarity?'载流子偏向 D · D 高电势 · Uᴅᴄ > 0':'载流子偏向 D · C 高电势 · Uᴅᴄ < 0';
      }},
  };

  function setup(name,root,deck){
    const model=instruments[name], host=root.closest('.slide');
    const cameraButton=name==='flow'?'端视':'正视';
    const cameraMode=name==='flow'?'end':'front';
    const cameraControls=model.flat?'':'<button type="button" data-camera="'+cameraMode+'">'+cameraButton+'</button>'+
      '<button type="button" data-camera="iso">复位视角</button>';
    root.innerHTML='<canvas class="l7-view" aria-label="'+root.dataset.label+'"></canvas>'+
      '<div class="l7-status" aria-live="off"></div><div class="l7-controls">'+
      model.buttons.map(([label,val])=>'<button type="button" data-mode="'+val+'">'+label+'</button>').join('')+
      cameraControls+'</div>';
    const canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d'),status=root.querySelector('.l7-status');
    const modeButtons=[...root.querySelectorAll('[data-mode]')];
    const [yaw,pitch]=model.pose;
    const view={yaw,pitch};
    const state={mode:model.mode,time:0,manual:0};
    let active=false, raf=0,last=0,pid=null,start=null,step=0;
    const knowledge=host.querySelector('.kn');
    const staged=knowledge.hasAttribute('data-kn-staged');
    function sync(){
      const shown=knowledge.querySelectorAll(staged?'[data-demo-level].show':':scope > .f.show');
      const level=[...shown].reduce((max,el)=>Math.max(max,Number(staged?el.dataset.demoLevel:el.dataset.step)),0);
      if(level!==step){step=level;state.manual=0;state.time=0;}
      kick();
    }
    const observer=new MutationObserver(sync);
    observer.observe(knowledge,{attributes:true,attributeFilter:['class'],subtree:true});
    function controls(){
      modeButtons.forEach(b=>{
        if(name==='flow'||name==='cyclo')return;
        b.setAttribute('aria-pressed',String(state.mode===Number(b.dataset.mode)));
      });
    }
    controls();
    function fit(){
      const p=Math.min(2,Math.max(1,deck.pixelRatio()));
      const w=Math.round(canvas.clientWidth*p),h=Math.round(canvas.clientHeight*p);
      if(!w||!h)return;
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
      kick();
    }
    function frame(now){
      raf=0;
      if(!active || !canvas.clientWidth)return;
      const w=canvas.clientWidth,h=canvas.clientHeight,d=canvas.width/w;
      const dt=last?Math.min(.038,(now-last)/1000):0;
      last=now;
      state.time+=dt;
      ctx.setTransform(d,0,0,d,0,0);
      const wash=ctx.createLinearGradient(0,0,0,h);
      wash.addColorStop(0,'#fcfeff');wash.addColorStop(1,'#edf5fa');
      ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
      const level=Math.max(step,state.manual);
      const text=model.draw(renderer(canvas,ctx,view,model.scale,model.lift,model.flat),level,state,view);
      if(status.textContent!==text)status.textContent=text;
      if(level>0)kick();
    }
    function kick(){if(active&&!raf)raf=requestAnimationFrame(frame);}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.camera){
        view.yaw=b.dataset.camera==='end'?Math.PI/2:(b.dataset.camera==='front'?0:yaw);
        view.pitch=b.dataset.camera==='iso'?pitch:0;
      }else if(b.dataset.mode!==undefined){
        if(model.action)model.action(state); else state.mode=Number(b.dataset.mode);
        state.time=0; state.manual=5; controls();
      }
      kick();
    });
    if(!model.flat){
      canvas.addEventListener('pointerdown',e=>{
        if(pid!==null||e.button!==0)return;
        pid=e.pointerId;start=[e.clientX,e.clientY,view.yaw,view.pitch];
        e.preventDefault();canvas.setPointerCapture(pid);canvas.classList.add('dragging');
      });
      canvas.addEventListener('pointermove',e=>{
        if(e.pointerId!==pid)return;
        const k=canvas.clientWidth/canvas.getBoundingClientRect().width*.007;
        view.yaw=start[2]-(e.clientX-start[0])*k;
        view.pitch=clamp(start[3]+(e.clientY-start[1])*k,-1.42,1.42);
        kick();
      });
      function release(e){
        if(e.pointerId!==pid)return;
        pid=null;start=null;canvas.classList.remove('dragging');
      }
      canvas.addEventListener('pointerup',release);
      canvas.addEventListener('pointercancel',release);
      canvas.addEventListener('lostpointercapture',release);
    }
    return {resize:fit,enter(){active=true;last=0;fit();sync();},
      leave(){active=false;last=0;if(raf)cancelAnimationFrame(raf);raf=0;}};
  }
  for(const name of Object.keys(instruments))Deck.register('l7-'+name,(root,deck)=>setup(name,root,deck));
})();

