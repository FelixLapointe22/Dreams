/* Simulation 2D locale. Les coordonnées restent dans le repère de l’illustration
   de 1 501 × 1 048, y compris après une rotation de la tablette. */
function creerJardin(s, ui) {
  'use strict';
  const $ = id => document.getElementById(id);
  const scene = $('scene');
  const fond = $('dessin').getContext('2d');
  const effets = $('effets').getContext('2d');
  const reduire = matchMedia('(prefers-reduced-motion: reduce)');
  const ecart = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
  const entre = (v,a,b) => Math.max(a,Math.min(b,v));
  const copie = obj => JSON.parse(JSON.stringify(obj));
  const initial = {x:907, y:524};
  const formes = ['Sphère','Cube','Cylindre','Capsule','Anneau'];
  const objets = ['Dalle','Pilier','Rocher','Cristal','Buisson','Arche'];
  const gadgets = ['Zone','Horloge','Moteur','Pose clé','Relais','Orbe','Son'];
  const symboles = ['zone','horloge','moteur','pose','relais','orbe','son'];
  const niveaux = [0,1,3,3,2,2,3];
  const exemples = [[0,6],[1,2],[5,3]];
  const transform = ['echelle','angle','teinte','couleur','nom'];
  const attributs = ['zone','detection','portee','duree','horloge','course','transition','relais','sortie','volume'];

  function exemple(index) {
    const [a,b] = exemples[index];
    const emetteur={id:1,type:a,x:620,y:492};
    if(a===5)emetteur.sortie=1;
    return [emetteur,{id:2,type:b,x:1027,y:373}];
  }
  let doc = {traits:[], objets:[], nodes:exemple(0), fils:[[1,2]], exemple:0};
  const avant = [], apres = [];
  const orbesCollectes = new Set();
  let uid = 3, cible = null, source = null, premier = null, geste = null, attente = null;
  let cadre, sceneRect, k = 1, dpr = 1, anim = 0, sonde = null;
  let curseur = initial, depart = 0, temps = 0, tempsTest = 0;
  const selection = () => (s.mode==='objets' ? doc.objets : doc.nodes).find(o => o.id===cible);
  const logique = () => s.mode==='logique' && !s.jeu;
  const test = () => logique() && s.operation===3;
  const point = e => ({x:(e.clientX-cadre.left)/k, y:(e.clientY-cadre.top)/k});
  const pixel = p => ({x:cadre.left-sceneRect.left+p.x*k, y:cadre.top-sceneRect.top+p.y*k});

  function historique() {
    $('annuler').disabled = !avant.length || !!attente || test();
    $('retablir').disabled = !apres.length || !!attente || test();
  }
  function enregistrer(modifier) {
    avant.push(copie(doc));
    if (avant.length>40) avant.shift();
    apres.length=0;
    modifier();
    historique();
  }
  function naviguer(retablir) {
    const pile = retablir ? apres : avant;
    if (!pile.length || attente || test()) return;
    viderInteraction();
    (retablir ? avant : apres).push(doc);
    doc=pile.pop();
    ui.actualiser();
    ui.message(retablir?'Action rétablie':'Action annulée');
  }
  function viderInteraction() {
    cible=source=premier=geste=attente=sonde=null;
    curseur=initial;tempsTest=0;orbesCollectes.clear();
    ui.bandeau();
  }

  /* Motifs réutilisés dans les vignettes de la palette et dans le jardin. */
  function ovale(c,x,y,rx,ry,couleur,angle=0) {
    c.beginPath();
    c.ellipse(x,y,rx,ry,angle,0,Math.PI*2);
    c.fillStyle=couleur;
    c.fill();
  }
  function face(c,sommets,teinte) {
    c.beginPath();
    for (const [x,y] of sommets) c.lineTo(x,y);
    c.closePath();
    c.fillStyle=teinte;
    c.fill();
  }
  function melange(a,b,v) {
    const canal = (t,i) => parseInt(t.slice(i,i+2),16);
    return '#'+[1,3,5].map(i=>Math.round(canal(a,i)*(1-v)+canal(b,i)*v).toString(16).padStart(2,'0')).join('');
  }
  function volume(c,forme,teinte,creux=false,brillant=false) {
    const clair=melange(teinte,'#fff5ce',.56), sombre=melange(teinte,'#251731',.56);
    const g=c.createRadialGradient(-.35,-.48,.03,0,0,1.1);
    g.addColorStop(0,creux?sombre:clair);
    g.addColorStop(.55,teinte);
    g.addColorStop(1,creux?clair:sombre);
    if (forme===1) {
      face(c,[[0,-1],[1,-.55],[0,0],[-1,-.55]],creux?sombre:clair);
      face(c,[[-1,-.55],[0,0],[0,1],[-1,.46]],teinte);
      face(c,[[0,0],[1,-.55],[1,.46],[0,1]],creux?clair:sombre);
    } else if (forme===2) {
      c.fillStyle=g; c.fillRect(-.77,-.66,1.54,1.32);
      ovale(c,0,.66,.77,.33,g);ovale(c,0,-.66,.77,.33,creux?sombre:clair);
    } else if (forme===3) {
      c.rotate(-.72);c.lineCap='round';c.strokeStyle=g;c.lineWidth=1.15;
      c.beginPath();c.moveTo(-.58,0);c.lineTo(.58,0);c.stroke();
    } else if (forme===4) {
      c.lineWidth=.45;c.strokeStyle=g;
      c.beginPath();c.ellipse(0,0,.83,.62,-.38,0,Math.PI*2);c.stroke();
    } else {
      ovale(c,0,0,1,1,g);
      if (!creux) ovale(c,-.39,-.56,brillant ? .28 : .19,.09,'#fffde899',-.6);
    }
  }
  function objet(c,type,p) {
    const base=['#bb987b','#bdaba2','#777c88','#37d6df','#559b4c','#a47e66'][type];
    const t=melange(base,p.couleur,p.teinte/100), clair=melange(t,'#ffffcc',.48), fonce=melange(t,'#171c3c',.52);
    c.rotate(p.angle*Math.PI/180);
    if (type===0 || type===1) {
      if (type===0) c.scale(1.15,.53);
      volume(c,type===0?1:2,t);
    } else if (type===2) {
      face(c,[[-1,.1],[-.6,-.6],[.15,-.8],[.89,-.3],[1,.49],[.22,.82],[-.77,.7]],t);
      face(c,[[-1,.1],[-.6,-.6],[.15,-.8],[.45,-.2],[-.22,.11]],clair);
      face(c,[[.45,-.2],[.89,-.3],[1,.49],[.22,.82],[-.77,.7],[-.25,.42]],fonce);
    } else if (type===3) {
      face(c,[[0,-1.1],[-.7,-.2],[-.43,.8],[.25,1],[.68,.45],[.61,-.5]],t);
      face(c,[[0,-1.1],[-.7,-.2],[-.43,.8],[-.08,.6],[.08,-.22]],clair);
      face(c,[[.61,-.5],[.68,.45],[.25,1],[-.08,.6]],fonce);
    } else if (type===4) {
      for (const [x,y,r] of [[-.49,.17,.64],[.5,.17,.62],[.03,-.19,.76],[-.08,.38,.55]]) {
        c.save();c.translate(x,y);c.scale(r,r);volume(c,0,t);c.restore();
      }
    } else {
      for (const [delta,couleur] of [[.12,fonce],[0,t],[-.055,clair]]) {
        c.lineWidth=couleur===clair ? .06 : .36;c.strokeStyle=couleur;
        c.beginPath();c.moveTo(-.8+delta,.96);c.arc(delta,0,.8,Math.PI,Math.PI*2);c.lineTo(.8+delta,.96);c.stroke();
      }
    }
  }
  function pinceau(c,p,i) {
    const t=p.couleur;
    c.scale(p.etirement/1.25,p.epaisseur);
    const v=p.variation/100;
    const nuance=melange(t,i%2?'#fffcd7':'#321e39',v);
    if(p.profil===2) {
      for(let j=-3;j<=3;j++) {
        c.fillStyle=j%2?nuance:melange(t,'#feffe7',.24);
        c.beginPath();c.moveTo(j*.14,.4);c.quadraticCurveTo(j*.08,-.4,j*.29,-1-Math.sin(i+j)*.35);
        c.lineTo(j*.14+.14,.4);c.fill();
      }
    } else if (p.profil===3) {
      c.rotate(i*.33);c.fillStyle=nuance;c.fillRect(-.67,-.65,1.3,1.31);
    } else if(p.profil===4) {
      c.globalAlpha*=.52;ovale(c,0,0,.8,.7,nuance);ovale(c,.32,-.2,.6,.68,nuance);ovale(c,-.48,.05,.62,.48,nuance);
    } else {
      ovale(c,0,0,1,p.profil===1 ? .39 : .7,nuance,-.44);
      ovale(c,-.23,-.27,.52,.05,'#fff6',-.45);
    }
  }
  function vignette(canvas) {
    const type=canvas.dataset.image, i=Number(canvas.dataset.index);
    const c=canvas.getContext('2d');
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,112,88);
    c.save();c.translate(56,44);c.scale(37,37);
    if(type==='forme') volume(c,i,s.couleur);
    else if(type==='objet') objet(c,i,{angle:0,teinte:0,couleur:s.couleur});
    else {
      c.scale(.8,.75);c.translate(0,.19);
      pinceau(c,{...s,couleur:['#739dd5','#ef8148','#77b965','#da91b2','#b4d8ff'][i],profil:i,epaisseur:1,etirement:1.25},2);
    }
    c.restore();
  }
  function trait(c,t) {
    const p=t.options;
    if(p.mode==='animer')return;
    c.save();
    if(p.lueur) {c.shadowColor=p.couleur;c.shadowBlur=p.lueur/4;}
    if(p.mode==='peindre') {
      c.globalAlpha=p.opacite/100;
      if(p.plan) {c.shadowColor='#36427988';c.shadowBlur=10;c.shadowOffsetY=12;}
    }
    t.points.forEach(({x,y,r},i)=>{
      c.save();c.translate(x,y);c.scale(r,r);
      if(p.mode==='modeler') {
        if(p.operationSculpt)c.scale(1,.65);
        volume(c,p.forme,p.couleur,p.operationSculpt,p.matiere===2);
      } else if(p.mode==='peindre') {
        pinceau(c,p,i);
      } else {
        const g=c.createRadialGradient(0,0,.02,0,0,1);
        const couleur=p.canaux&1?p.couleur:['#f6daa5','#ffdeb9','#cfe3ff'][p.matiere];
        g.addColorStop(0,couleur+(p.canaux&1?'b4':'48'));g.addColorStop(1,couleur+'00');
        ovale(c,0,0,1,1,g);
        if(p.canaux&2) ovale(c,-.13,-.24,.43,.06,'rgba(255,255,255,'+(100-p.rugosite)/120+')',-.5);
        if(p.canaux&4){c.scale(.49,.49);c.globalAlpha=.6;pinceau(c,{...p,couleur},i);}
      }
      c.restore();
    });
    c.restore();
  }
  function dessinerObjet(o,actif=false) {
    fond.save();fond.translate(o.x,o.y);fond.scale(38*o.echelle,38*o.echelle);
    ovale(fond,0,.72,1.22,.36,'#24183342');
    objet(fond,o.type,o);
    if(actif) {fond.lineWidth=.08;fond.strokeStyle='#ffdf93';fond.beginPath();fond.arc(0,0,1.4,0,Math.PI*2);fond.stroke();}
    fond.restore();
  }
  function marque(c,p,r,negatif=false) {
    c.save();c.translate(p.x,p.y);
    c.lineWidth=2/k;c.strokeStyle='#fffef6';c.shadowColor='#191a39a6';c.shadowBlur=4;
    if(negatif)c.setLineDash([7/k,5/k]);
    c.beginPath();
    if(s.mode==='modeler'&&s.forme===1)c.rect(-r,-r*.55,r*2,r*1.1);
    else c.ellipse(0,0,r,r*.41,-.28,0,Math.PI*2);
    c.stroke();ovale(c,0,0,3/k,2/k,'white');c.restore();
  }
  function nettoyer(c) {
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);
    c.setTransform(dpr*k,0,0,dpr*k,(cadre.left-sceneRect.left)*dpr,(cadre.top-sceneRect.top)*dpr);
  }
  function graphe() {
    const groupe=$('boitiers');
    groupe.replaceChildren();
    if(!logique())return;
    fond.save();
    for(const [de,vers] of doc.fils) {
      const a=doc.nodes.find(n=>n.id===de), b=doc.nodes.find(n=>n.id===vers);
      if(!a||!b)continue;
      const milieu=(a.x+b.x)/2;
      fond.beginPath();fond.moveTo(a.x,a.y);fond.bezierCurveTo(milieu,a.y,milieu,b.y,b.x,b.y);
      fond.lineWidth=5/k;fond.strokeStyle='#263049c9';fond.stroke();
      fond.lineWidth=2.5/k;fond.strokeStyle='#ffca7c';fond.stroke();
      const angle=Math.atan2(2*(b.y-a.y),b.x-a.x);
      fond.save();fond.translate(milieu,(a.y+b.y)/2);fond.rotate(angle);fond.scale(1/k,1/k);
      face(fond,[[7,0],[-5,6],[-5,-6]],'#ffca7c');fond.restore();
    }
    for(const n of doc.nodes) {
      const pos=pixel(n);
      const el=document.createElement('span');
      el.dataset.id=n.id;el.classList.toggle('actif',n.id===cible||n.id===source);
      el.style.left=pos.x+'px';el.style.top=pos.y+'px';
      el.innerHTML=ui.icone(symboles[n.type])+gadgets[n.type];
      groupe.append(el);
    }
    fond.restore();
  }
  function rayon() {
    const taille=12+88*Math.pow(s.rayon/.46,.68)*.45;
    return taille*Math.min(1,s.rayon/.08);
  }
  function copies(a,b) {
    const n=ecart(a,b)*k<12?1:s.copies;
    return Array.from({length:n},(_,i)=>{
      const f=n===1?0:i/(n-1);
      return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f-72*s.arc*4*f*(1-f),
        type:s.objet,echelle:s.echelle,angle:s.angle,teinte:s.teinte,couleur:s.couleur,nom:''};
    });
  }
  function rafraichir() {
    if (!cadre)return;
    historique();
    nettoyer(fond);
    doc.traits.forEach(t=>trait(fond,t));
    for(const o of doc.objets) {
      const actif=o.id===cible && s.mode==='objets' && !s.jeu;
      dessinerObjet(actif?{...o,echelle:s.echelle,angle:s.angle,teinte:s.teinte,couleur:s.couleur,...geste?.position}:o,actif);
    }
    const action=geste||attente;
    if(action?.type==='trait') {
      const t=action.trait;
      if(t.options.mode==='modeler'&&t.options.application) {
        t.options={...s};t.points[0].r=rayon()*.78;
      }
      trait(fond,t);
    }
    if(action?.type==='serie') {
      fond.globalAlpha=.86;
      copies(action.debut,action.fin).forEach(o=>dessinerObjet(o));
      fond.globalAlpha=1;
    }
    if(premier)marque(fond,premier,20);
    if(!s.jeu&&s.pointeur&&['modeler','peindre','teinter','animer'].includes(s.mode)&&!attente)
      marque(fond,curseur,rayon(),s.mode==='modeler'&&s.operationSculpt);
    graphe();
    cancelAnimationFrame(anim);
    animation(performance.now());
  }

function effet(t) {
    const {mouvement,cycle,intensite,couleur}=t.options;
    if(mouvement===5 && !cycle)return;
    const c=effets, a=intensite/70;
    c.save();
    c.strokeStyle=cycle?'hsl('+temps*cycle+' 96% 75%)':mouvement===4?couleur:'#efffff';
    c.lineWidth=2.8/k;c.lineCap='round';c.shadowColor='#fff6c3';c.shadowBlur=6;
    t.points.forEach(({x,y,r},i)=>{
      const phase=temps*2.2+i*.6;
      c.save();c.translate(x,y);c.scale(r,r);
      c.lineWidth=.055;
      if(mouvement===0) {
        for(let j=-2;j<=2;j++) {
          c.beginPath();c.moveTo(j*.23,.28);c.quadraticCurveTo(j*.25,-.4,j*.3+.42*Math.sin(phase)*a,-.8);c.stroke();
        }
      } else if(mouvement<4) {
        for(let j=0;j<9;j++) {
          const f=((temps*.54+j*.33)%1);
          const u=Math.sin(j*16);
          c.globalAlpha=.3+.67*Math.sin(f*Math.PI);
          const dx=mouvement===2?2*f-1:u*.72+Math.cos(j+phase*3)*.1*a;
          const dy=mouvement===3 ? .44-f*1.3*a : Math.cos(j*17)*.48+Math.sin(j+phase*4)*.1*a;
          ovale(c,dx,dy,mouvement===2 ? .18 : .08,.07,c.strokeStyle);
        }
      } else {
        c.globalAlpha=.65+Math.sin(phase)*.28;
        c.beginPath();c.arc(0,0,mouvement===4 ? .6+.13*a*Math.cos(phase) : .63,0,Math.PI*2);c.stroke();
        ovale(c,0,0,.22,.22,c.strokeStyle);
      }
      c.restore();
    });
    c.restore();
  }
  function simulation() {
    const actifs=new Set();
    const c=effets;
    const total=tempsTest/Math.max(.1,s.duree);
    const phase=total%1;
    const avance=[Math.min(total,1),Math.max(1-total,0),phase,1-Math.abs(2*phase-1)][s.horloge];
    for(const n of doc.nodes) {
      if(n.type===1 && avance>.12)actifs.add(n.id);
      if(n.type!==0 && n.type!==5)continue;
      const config=n.id<=2?s:n;
      const r=n.type===0?config.portee*90:70;
      const boite=n.type===0 && config.zone;
      const dedans=sonde&&(boite?Math.max(Math.abs(n.x-sonde.x),Math.abs(n.y-sonde.y))<r:ecart(n,sonde)<r);
      if(dedans&&n.type===5)orbesCollectes.add(n.id);
      if(dedans||orbesCollectes.has(n.id))actifs.add(n.id);
      c.beginPath();
      if(boite)c.rect(n.x-r,n.y-r,2*r,2*r);else c.arc(n.x,n.y,r,0,Math.PI*2);
      c.fillStyle=dedans?'#efc06577':'#efc06533';c.fill();
      c.strokeStyle='#fffac4';c.lineWidth=2/k;c.stroke();
    }
    const tous=doc.nodes.every(n=>n.type!==5||orbesCollectes.has(n.id));
    for(let i=0;i<3;i++)for(const [de,vers] of doc.fils) {
      if(!actifs.has(de))continue;
      const origine=doc.nodes.find(n=>n.id===de);
      if(origine.type===5&&origine.sortie&&!tous)continue;
      actifs.add(vers);
    }
    for(const el of $('boitiers').children) {
      const id=Number(el.dataset.id);
      el.classList.toggle('signal',actifs.has(id));
      const n=doc.nodes.find(o=>o.id===id);
      if (n.type===2 && doc.fils.some(([,to])=>to===n.id)) {
        const horloge=doc.fils.some(([from,to])=>to===n.id&&doc.nodes.some(v=>v.id===from&&v.type===1));
        const signal=horloge?avance:Number(actifs.has(n.id));
        c.save();c.translate(n.x,n.y+135-signal*65*(n.id<=2?s.course:n.course));c.scale(48,48);
        objet(c,0,{angle:0,couleur:s.couleur,teinte:0});c.restore();
      }
      if(actifs.has(id)&&n.type===3) {
        c.save();c.translate(n.x,n.y+90);c.scale(46,46);
        objet(c,5,{angle:0,couleur:'#ffd55d',teinte:70});c.restore();
      }
      if(actifs.has(id)&&n.type===6)marque(c,n,(48+Math.sin(tempsTest*6)*9)/k);
    }
    if(sonde){ovale(c,sonde.x,sonde.y,12/k,12/k,'#20273f');ovale(c,sonde.x,sonde.y,9/k,9/k,'#ffcd86');}
  }
  function animation(t) {
    nettoyer(effets);
    const animes=doc.traits.filter(v=>v.options.mode==='animer');
    if(geste?.trait?.options.mode==='animer')animes.push(geste.trait);
    if(!animes.length&&!test())return;
    const delta=Math.max(0,Math.min(.05,(t-depart)/1000));
    if(!s.pause)temps+=delta;
    if(test())tempsTest+=delta;
    depart=t;
    animes.forEach(effet);
    if(test())simulation();
    if((test()||!s.pause)&&!reduire.matches)anim=requestAnimationFrame(animation);
  }
  function dimensionner() {
    sceneRect=scene.getBoundingClientRect();
    cadre=$('cadre').getBoundingClientRect();k=cadre.width/1501;
    dpr=Math.min(2,devicePixelRatio||1);
    for(const ctx of [fond,effets]){
      ctx.canvas.width=Math.round(sceneRect.width*dpr);
      ctx.canvas.height=Math.round(sceneRect.height*dpr);
    }
    geste=null;
    rafraichir();
  }
  function chargerExemple(index) {
    viderInteraction();
    enregistrer(()=>{
      doc.exemple=index;
      doc.nodes=exemple(index).concat(doc.nodes.filter(n=>n.id>2));
      doc.fils=[[1,2],...doc.fils.filter(([a,b])=>a>2&&b>2)];
    });
    s.operation=3;depart=performance.now();
    ui.actualiser();
  }
  function supprimer() {
    if(!selection())return;
    enregistrer(()=>{
      if(s.mode==='objets')doc.objets=doc.objets.filter(o=>o.id!==cible);
      else {
        doc.nodes=doc.nodes.filter(n=>n.id!==cible);
        doc.fils=doc.fils.filter(([a,b])=>a!==cible && b!==cible);
      }
    });
    cible=null;
    ui.actualiser();
  }
  function selectionner(o) {
    cible=o?.id??null;
    if(!o)return;
    if(s.mode==='objets')s.objet=o.type;else s.gadget=o.type;
    for(const cle of s.mode==='objets'?transform:attributs)if(Object.hasOwn(o,cle))s[cle]=o[cle];
  }
  function modifier(cle) {
    const o=selection();
    if(o&&(s.mode==='objets'?transform:attributs).includes(cle)&&o[cle]!==s[cle])
      enregistrer(()=>{o[cle]=s[cle];});
  }
  function dernier(elements,p,rayonPx) {
    return elements.slice().reverse().find(o=>ecart(o,p)<Math.max(rayonPx/k,(o.echelle||0)*45));
  }
  function connecter(id) {
    const a=doc.nodes.find(n=>n.id===source), b=doc.nodes.find(n=>n.id===id);
    if(!b){ui.message('Choisissez un boîtier du jardin.');return;}
    if(!a){
      if(niveaux[b.type]===3){ui.message('Ce boîtier reçoit un signal. Choisissez une source.');return;}
      source=id;
      ui.bandeau('Sortie · '+gadgets[b.type],'Annuler le fil',()=>{source=null;ui.bandeau();ui.actualiser();});
    } else {
      if(niveaux[a.type]>=niveaux[b.type]){ui.message('Destination incompatible. Essayez un moteur, une pose ou un son.');return;}
      if(doc.fils.some(([de,vers])=>a.id===de&&b.id===vers)){ui.message('Ces boîtiers sont déjà reliés.');return;}
      enregistrer(()=>doc.fils.push([a.id,b.id]));
      source=null;
      ui.bandeau();
      ui.message(gadgets[a.type]+' → '+gadgets[b.type]);
    }
    ui.actualiser();
  }
  function logiqueAuPoint(p) {
    const n=dernier(doc.nodes,p,32);
    if(s.operation===3){
      sonde=p;
      if(reduire.matches)rafraichir();
    } else if(s.operation===2)connecter(n?.id);
    else if(s.operation===1) {
      selectionner(n);
      ui.actualiser();
      if(n)ui.ouvrir('outil');else ui.message('Touchez un boîtier pour régler ses propriétés.');
    } else if(n) {
      selectionner(n);s.operation=1;ui.actualiser();ui.ouvrir('outil');
    } else {
      const node={...p,type:s.gadget,id:uid++};
      for(const cle of attributs)node[cle]=s[cle];
      enregistrer(()=>doc.nodes.push(node));
      ui.actualiser();ui.message(gadgets[node.type]+' · ajouté au jardin');
    }
  }

  function commencer(p) {
    if(logique())return {type:'logique',debut:p};
    if(s.mode==='objets'){
      if(s.actionObjet) {
        const objet=dernier(doc.objets,p,30);
        selectionner(objet);ui.actualiser();
        if(!objet){ui.message('Touchez un objet que vous avez posé.');return null;}
        return {type:'deplacer',objet,debut:p,position:{x:objet.x,y:objet.y}};
      }
      return {type:'serie',debut:premier||p,fin:p};
    }
    if(s.mode==='teinter'&&!s.canaux){ui.message('Activez Teinte, Matière ou Texture.');return null;}
    curseur=p;
    return {type:'trait',trait:{options:{...s},points:[{...p,r:rayon()*.78}]}};
  }
  function suivre(action,p) {
    if(action.type==='logique'){
      if(test())logiqueAuPoint(p);
      return;
    }
    if(action.type==='serie')action.fin=p;
    if(action.type==='deplacer'){
      action.position={x:action.objet.x+p.x-action.debut.x,y:action.objet.y+p.y-action.debut.y};
    }
    if(action.type==='trait'){
      curseur=p;
      const t=action.trait, r=rayon()*.78;
      if(s.mode==='modeler'&&s.application)t.points[0]={...p,r};
      else {
        const debut=t.points.at(-1), d=ecart(debut,p);
        const pas=Math.max(3,r*(s.mode==='animer' ? .9 : s.mode==='modeler' ? .6-.48*s.fusion : .39));
        const n=Math.floor(d/pas);
        for(let i=1;i<=n;i++)t.points.push({x:debut.x+(p.x-debut.x)*i/n,y:debut.y+(p.y-debut.y)*i/n,r});
      }
    }
    rafraichir();
  }
  function valider(action) {
    attente=null;premier=null;ui.bandeau();
    if(action.type==='serie') {
      const groupe=copies(action.debut,action.fin);
      enregistrer(()=>groupe.forEach(o=>doc.objets.push({...o,id:uid++})));
      ui.message(objets[s.objet]+' × '+groupe.length+' · '+(groupe.length>1?'Série posée':'Objet posé'));
    } else if(action.type==='deplacer') {
      if(ecart(action.objet,action.position)>1)enregistrer(()=>Object.assign(action.objet,action.position));
      else ui.ouvrir('outil');
    } else if(action.type==='trait') {
      const t=action.trait;
      if(t.options.mode==='animer'&&s.mouvement===5) {
        enregistrer(()=>{
          doc.traits=doc.traits.filter(o=>o.options.mode!=='animer'||!o.points.some(a=>t.points.some(b=>ecart(a,b)<a.r+b.r)));
          if(s.cycle)doc.traits.push(t);
        });
      } else enregistrer(()=>doc.traits.push(t));
    }
    rafraichir();
  }
  function annulerPose() {
    attente=premier=null;ui.bandeau();rafraichir();
  }
  function terminer(action,p,doigt) {
    if(action.type==='logique'){logiqueAuPoint(p);return;}
    if(action.type==='serie'&&s.deuxPoints&&!premier){
      premier=p;ui.bandeau('Second point','Annuler',annulerPose);rafraichir();return;
    }
    premier=null;
    if(doigt&&(action.type==='serie'||(s.mode==='modeler'&&s.application))) {
      attente=action;
      const nb=action.type==='serie'?copies(action.debut,action.fin).length:1;
      ui.bandeau(nb>1?nb+' objets':'Aperçu','Annuler',annulerPose,
        s.mode==='modeler'&&s.operationSculpt?'Creuser':'Poser',()=>valider(action));
      rafraichir();
    } else valider(action);
  }
  const contacts=new Set();
  scene.addEventListener('pointerdown',e=>{
    if(e.button!==0||s.jeu)return;
    scene.setPointerCapture(e.pointerId);
    contacts.add(e.pointerId);
    if(contacts.size>1){geste=null;rafraichir();return;}
    if(ui.fermer()||attente)return;
    geste=commencer(point(e));
    if(geste){geste.id=e.pointerId;rafraichir();}
  });
  scene.addEventListener('pointermove',e=>{
    if(geste?.id===e.pointerId)suivre(geste,point(e));
  });
  scene.addEventListener('pointerup',e=>{
    contacts.delete(e.pointerId);
    if(geste?.id!==e.pointerId)return;
    const action=geste,p=point(e);
    suivre(action,p);
    geste=null;
    terminer(action,p,e.pointerType==='touch');
  });
  function interrompre(e){
    contacts.delete(e.pointerId);
    if(geste?.id===e.pointerId){geste=null;rafraichir();}
  }
  scene.addEventListener('pointercancel',interrompre);
  scene.addEventListener('lostpointercapture',interrompre);
  scene.addEventListener('keydown',e=>{
    if(s.jeu||!['Enter',' '].includes(e.key))return;
    e.preventDefault();
    if(ui.fermer()||attente)return;
    const action=commencer(initial);
    if(action)terminer(action,initial,false);
  });
  new ResizeObserver(dimensionner).observe(scene);
  reduire.addEventListener('change',rafraichir);
  dimensionner();
  return {formes,objets,gadgets,symboles,vignette,rafraichir,naviguer,selection,modifier,supprimer,
    viderInteraction,chargerExemple,connecter,test,annulerPose,
    get contenu(){return doc;},
    get pose(){return !!(attente||premier);},
    get source(){return source;},
    retirerFil(i){enregistrer(()=>doc.fils.splice(i,1));ui.actualiser();},
    choisir(id){selectionner((s.mode==='objets'?doc.objets:doc.nodes).find(o=>o.id===id));ui.actualiser();},
    effacer() {
      viderInteraction();
      enregistrer(()=>{doc={traits:[],objets:[],nodes:exemple(0),fils:[[1,2]],exemple:0};});
      ui.actualiser();
    }
  };
}
