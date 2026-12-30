/* Un seul état pour les raccourcis du pouce et les fiches. Aucune dépendance
   au moteur 3D, au réseau, au stockage ou aux projets de l’utilisateur. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const modes = Array.from(document.querySelectorAll('[data-mode]'));
  const noms = Object.fromEntries(modes.map(el=>[el.dataset.mode,el.textContent.trim()]));
  const textures = ['Velours','Gouache','Brins','Mosaïque','Nuage'];
  const mouvements = ['Brise','Frisson','Courant','Vapeur','Pulsation','Immobile'];
  const descriptions = ['Balayez les brins pour les faire onduler.','Effleurez une surface pour la faire frémir.',
    'Glissez pour tracer un courant.','Balayez la zone pour faire monter la brume.',
    'Touchez une zone pour y faire pulser un éclat.','Passez sur un mouvement pour le retirer.'];
  const iconesEffets = ['air','texture','moteur','goutte','zone','stop'];
  const circuits = ['Zone → Son','Horloge → Moteur','Tous les orbes → Pose clé'];
  const couleurs = {'#d47c4b':'Terre cuite','#e2a857':'Ocre doré','#dfd3c3':'Argile ivoire',
    '#4f9d59':'Mousse clairière','#388e84':'Sauge profonde','#4a86b8':'Azur céleste',
    '#c8523b':'Braise corail','#6e5243':'Écorce brune','#8c96a0':'Acier poli'};
  const s = {
    mode:'modeler', droit:0, jeu:false, pointeur:true, conseils:true,
    forme:0, operationSculpt:0, application:0, rayon:.46, couleur:'#d47c4b', fusion:.24, precision:1,
    profil:0, plan:0, etirement:1.25, opacite:96, variation:8, matiere:1, rugosite:58, lueur:0,
    epaisseur:1, relief:12, canaux:3, mouvement:0, pause:false, intensite:70, cycle:0,
    objet:0, actionObjet:0, deuxPoints:0, copies:4, arc:.45, echelle:.9, angle:0, teinte:0, nom:'',
    operation:0, gadget:0, zone:0, portee:1.5, detection:0, duree:3, horloge:3, course:1,
    transition:1, relais:0, sortie:0, volume:70
  };
  const fiche=$('fiche'), contenu=$('contenu'), palette=$('palette'), rayon=$('rayon');
  const icone=(id,classe='')=>`<svg class="${classe}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const formater=(n,dec=2)=>Number(n).toFixed(dec).replace('.',',');
  const echapper=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  const titreCouleur=()=>couleurs[s.couleur]||s.couleur.toUpperCase();
  const miniature=(type,index)=>`<canvas width="112" height="88" aria-hidden="true" data-image="${type}" data-index="${index}"></canvas>`;
  let panneau='', minuterie, origine, actionBandeau;
  const melange=[];
  const jardin=creerJardin(s,{actualiser,ouvrir,fermer,message,bandeau,icone});

  function message(texte,duree=2100) {
    const zone=$('message');
    clearTimeout(minuterie);
    zone.textContent=texte;
    zone.hidden=!texte;
    if(texte)minuterie=setTimeout(()=>zone.hidden=true,duree);
  }
  function bandeau(texte,non,annuler,oui,valider) {
    const barre=$('bandeau');
    barre.hidden=!texte;
    barre.replaceChildren();
    actionBandeau=annuler;
    if(!texte)return;
    message('');
    barre.innerHTML=`<span>${texte}</span><button>${non}</button>`+(oui?`<button class="important">${oui}</button>`:'');
    barre.children[1].onclick=()=>{fermer();annuler();};
    if(oui)barre.children[2].onclick=()=>{fermer();valider();};
  }
  function conseil() {
    switch(s.mode) {
      case 'modeler': {
        const action=s.operationSculpt?'creuser':'ajouter du volume';
        return s.application?'Touchez pour '+action+' en une empreinte.':'Glissez sur l’île pour '+action+'.';
      }
      case 'peindre': return s.plan?'Tracez un ruban suspendu dans les airs.':'Suivez le sol pour déposer un ruban texturé.';
      case 'teinter': return ['Choisissez au moins une propriété.','Changez la couleur en préservant la finition.','Modifiez la finition en conservant la couleur.',
        'Modifiez la couleur et la finition en préservant le grain.','Appliquez uniquement le grain de la texture.',
        'Retouchez la couleur et le grain.','Retouchez la finition et le grain.','Retouchez la couleur, la finition et le grain.'][s.canaux];
      case 'animer': return s.pause?'Effets en pause. Touchez Reprendre pour les revoir.':descriptions[s.mouvement];
      case 'objets': return s.actionObjet?'Touchez un objet ajouté ou faites-le glisser.':s.deuxPoints?'Touchez le début puis la fin de la série.':'Touchez pour poser un objet ou glissez pour en répéter plusieurs.';
      case 'logique': return ['Touchez le jardin pour déposer un gadget.','Touchez un boîtier pour le configurer.',
        'Touchez la source puis la destination du fil.', ['Déplacez la sonde dans la zone. Le signal du son est visuel.',
          'L’horloge commande le déplacement de la dalle.','Touchez chaque orbe pour faire apparaître l’arche.'][jardin.contenu.exemple]][s.operation];
    }
  }

  /* Les boutons de palette et les commandes des fiches appellent les mêmes actions. */
  function bouton(attrs,texte,label,classe='') {
    return `<button class="${classe}" ${attrs} aria-label="${echapper(label)}" title="${echapper(label)}">${texte}</button>`;
  }
  const commande=(id,label,symbole,classe='ligne')=>bouton(`data-action="${id}"`,(symbole?icone(symbole):'')+label,label,classe);
  const choix=(key,i)=>`data-cle="${key}" data-choix="${i}" aria-pressed="${s[key]===i}"`;
  const raccourci=(attrs,id,label,court=label)=>bouton(attrs,icone(id)+court,label,'outil');
  const menu=id=>`data-menu="${id}" aria-expanded="${panneau===id}" aria-controls="fiche"`;
  const liste=(id,label,visuel)=>bouton(menu(id),visuel+icone('chevron','fleche'),label);
  function rail() {
    const a=[];
    const ajout=(label,sign,i)=>bouton(choix('operationSculpt',i),`<span class="pastille">${icone(sign)}</span>`,label);
    if(s.mode==='modeler')a.push(liste('forme','Forme · '+jardin.formes[s.forme],miniature('forme',s.forme)),
      ajout('Ajouter','plus',0),ajout('Creuser','moins',1));
    if(s.mode==='peindre')a.push(liste('profil','Texture · '+textures[s.profil],miniature('profil',s.profil)),
      raccourci(choix('plan',0),'surface','Surface'),raccourci(choix('plan',1),'air','Air'));
    if(s.mode==='teinter') {
      ['Teinte','Matière','Texture'].forEach((label,i)=>a.push(raccourci(
        `data-canal="${i}" aria-pressed="${!!(s.canaux&(1<<i))}"`,['goutte','matiere','texture'][i],label)));
    }
    if(s.mode==='animer')a.push(liste('mouvement','Mouvement · '+mouvements[s.mouvement],icone(iconesEffets[s.mouvement])),
      raccourci('data-action="pause"',s.pause?'lecture':'pause',s.pause?'Reprendre':'Pause',s.pause?'Reprise':'Pause'),
      raccourci(menu('intensite'),'curseurs','Intensité',s.intensite+' %'));
    if(s.mode==='objets')a.push(liste('objet','Catalogue · '+jardin.objets[s.objet],miniature('objet',s.objet)),
      raccourci(choix('actionObjet',0),'placer','Placer'),raccourci(choix('actionObjet',1),'selection','Sélectionner','Sélect.'),
      raccourci(menu('outil'),s.actionObjet?'curseurs':'pile','Réglages des objets',s.actionObjet?'Ajuster':'Série'));
    if(s.mode==='logique')a.push(liste('gadget','Gadgets · '+jardin.gadgets[s.gadget],icone(jardin.symboles[s.gadget])),
      raccourci(choix('operation',0),'plus','Ajouter'),raccourci(choix('operation',1),'selection','Sélectionner','Sélect.'),
      raccourci(choix('operation',2),'relier','Relier'),raccourci(choix('operation',3),jardin.test()?'stop':'lecture',jardin.test()?'Arrêter':'Tester'));
    const brosse=['modeler','peindre','teinter','animer'].includes(s.mode);
    palette.classList.toggle('seul',!brosse);
    palette.setAttribute('aria-label','Palette · '+noms[s.mode]);
    $('actions').innerHTML=a.join('');
    $('taille').hidden=!brosse;
    $('couleur').hidden=s.mode==='animer'||(s.mode==='teinter'&&!(s.canaux&1));
    $('couleur').setAttribute('aria-expanded',String(panneau==='couleur'));
    $('couleur').setAttribute('aria-label','Couleur · '+titreCouleur());
    $('couleur').title=titreCouleur();
    $('valeur').setAttribute('aria-expanded',String(panneau==='rayon'));
    palette.style.setProperty('--pigment',s.couleur);
    palette.querySelectorAll('canvas').forEach(jardin.vignette);
    synchroniserRayon();
  }
  function actualiser() {
    $('atelier').classList.toggle('droit',!!s.droit);
    $('atelier').classList.toggle('jeu',s.jeu);
    $('jouer').innerHTML=icone(s.jeu?'stop':'lecture')+`<span>${s.jeu?'Éditer':'Jouer'}</span>`;
    $('jouer').setAttribute('aria-pressed',String(s.jeu));
    $('projet').setAttribute('aria-expanded',String(panneau==='projet'));
    $('reglages').setAttribute('aria-expanded',String(panneau==='reglages'));
    for(const mode of modes) {
      const actif=mode.dataset.mode===s.mode;
      mode.setAttribute('aria-pressed',String(actif));
      mode.setAttribute('aria-expanded',String(actif&&panneau==='outil'));
      mode.title=actif?'Réglages de l’outil · '+noms[s.mode]:noms[mode.dataset.mode];
    }
    rail();
    if(jardin.test()&&$('bandeau').hidden)bandeau('Test en cours','Arrêter',()=>changer('operation',0,true));
    if(panneau)remplir();
    $('scene').setAttribute('aria-label',s.jeu?'Aperçu du jardin':noms[s.mode]+' · '+conseil());
    jardin.rafraichir();
  }
  function piste(input) {
    input.style.setProperty('--av',100*(input.valueAsNumber-Number(input.min))/(Number(input.max)-Number(input.min))+'%');
  }
  function synchroniserRayon() {
    const texte=formater(s.rayon);
    rayon.value=s.rayon<=.08?(s.rayon-.01)*25/.07:
      s.rayon<=.46?25+(s.rayon-.08)*25/.38:50+(s.rayon-.46)*50/1.74;
    piste(rayon);
    rayon.setAttribute('aria-valuetext',texte);
    $('valeur').textContent=texte;
    $('valeur').setAttribute('aria-label','Régler le rayon · '+texte);
    if($('precis')&&document.activeElement!==$('precis'))$('precis').value=texte;
    const double=contenu.querySelector('[data-param="rayon"]');
    if(double){double.value=s.rayon;mettreValeur(double);}
  }

  /* Champs des fiches */
  const champ=(titre,html)=>`<div class="champ" role="group" aria-label="${titre}"><span class="etiquette">${titre}</span>${html}</div>`;
  const segments=(titre,key,options)=>champ(titre,`<div class="segments">${options.map((t,i)=>bouton(choix(key,i),t,t)).join('')}</div>`);
  const section=(titre,html)=>`<details><summary>${titre}</summary><div>${html}</div></details>`;
  function grille(key,noms) {
    return `<div class="vignettes">${noms.map((nom,i)=>bouton(choix(key,i),
      (key==='gadget'?icone(jardin.symboles[i]):miniature(key,i))+nom,nom)).join('')}</div>`;
  }
  const curseur=(titre,key,min,max,pas=1,unite='')=>`<label class="champ"><span class="etiquette">${titre}<b></b></span>
    <input aria-label="${titre}" data-param="${key}" data-unite="${unite}" type="range" min="${min}" max="${max}" step="${pas}" value="${s[key]}"></label>`;
  const pourcent=(titre,key,min=0,max=100)=>curseur(titre,key,min,max,1,' %');
  function mettreValeur(el) {
    piste(el);
    const chiffres=(el.step.split('.')[1]||'').length;
    const texte=formater(el.valueAsNumber,chiffres)+el.dataset.unite;
    el.parentElement.querySelector('b').textContent=texte;el.setAttribute('aria-valuetext',texte);
  }
  function select(titre,key,options,valeur=s[key]) {
    return `<label class="champ"><span class="etiquette">${titre}</span><select aria-label="${titre}" data-liste="${key}">${
      options.map((o,i)=>{
        const [n,texte]=Array.isArray(o)?o:[i,o];
        return `<option value="${n}" ${valeur===n?'selected':''}>${echapper(texte)}</option>`;
      }).join('')}</select></label>`;
  }
  function nuancier() {
    return `<div class="pastilles">${Object.entries(couleurs).map(([code,nom])=>
      bouton(`data-pigment="${code}" aria-pressed="${code===s.couleur}"`,
        `<i class="nuance" style="--pigment:${code}">${code===s.couleur?'✓':''}</i>`,nom)).join('')}
      <label class="personnaliser" title="Couleur personnalisée"><i>${icone('plus')}</i>
        <input type="color" aria-label="Couleur personnalisée" value="${s.couleur}"></label></div>
      <p class="resultat">${titreCouleur()}</p>`;
  }
  function melangeur() {
    return nuancier()+`<p>${melange.length} / 7 gouttes ${melange.map(c=>`<i style="color:${c}">●</i>`).join(' ')}</p>`+
      commande('goutte','Ajouter une goutte','goutte')+
      (melange.length?commande('melanger','Mélanger',null,'important')+commande('vider','Vider le mélangeur'):'')+
      pourcent('Variation des couleurs','variation',0,45);
  }
  const finition=()=>segments('Matière','matiere',['Cire','Argile','Métal'])+pourcent('Rugosité','rugosite',6)+pourcent('Lueur','lueur');
  const grain=()=>select('Profil','profil',textures)+curseur('Épaisseur','epaisseur',.7,1.85,.01,' ×')+pourcent('Relief','relief');
  const taille=()=>curseur('Rayon','rayon',.01,2.2,.01);
  const aide=()=>`<p class="resultat">${conseil()}</p>`;
  const profilObjet=()=>curseur('Taille','echelle',.4,2,.01,' ×')+curseur('Rotation','angle',0,360,15,'°')+
    pourcent('Teinte','teinte',0,85)+section('Couleur',nuancier());

  function outils() {
    switch(s.mode) {
      case 'modeler':
        return aide()+segments('Volume','operationSculpt',['Ajouter','Creuser'])+select('Forme','forme',jardin.formes)+
          segments('Application','application',['En continu','Tampon'])+taille()+curseur('Fusion','fusion',.02,.85,.01)+
          section('Couleur',nuancier())+section('Matière',finition())+section('Texture',grain())+
          section('Précision de la scène',curseur('Précision','precision',.40,1.55,.01,' ×')+'<p>Réglage indicatif dans cette maquette 2D.</p>');
      case 'peindre':
        return aide()+segments('Tracé','plan',['Surface','Air'])+select('Texture','profil',textures)+taille()+
          curseur('Étirement','etirement',.5,2.8,.01,' ×')+pourcent('Opacité','opacite',15)+
          section('Couleur et mélangeur',melangeur())+section('Matière',finition())+
          section('Grain',curseur('Épaisseur','epaisseur',.7,1.85,.01,' ×')+pourcent('Relief','relief'));
      case 'teinter':
        return aide()+champ('Ce qui change',`<div class="segments">${['Teinte','Matière','Texture'].map((t,i)=>{
          const actif=!!(s.canaux&(1<<i));
          return bouton(`data-canal="${i}" aria-pressed="${actif}"`,(actif?'✓ ':'')+t,t);
        }).join('')}</div>`)+taille()+
          (s.canaux&1?nuancier()+pourcent('Variation des couleurs','variation',0,45):'')+
          (s.canaux&2?finition():'')+(s.canaux&4?grain():'');
      case 'animer':
        return aide()+select('Mouvement','mouvement',mouvements)+taille()+
          (s.mouvement===5?'':pourcent('Intensité','intensite',10,140))+pourcent('Cycle des couleurs','cycle')+
          commande('pause',s.pause?'Reprendre les effets':'Mettre en pause',s.pause?'lecture':'pause');
      case 'objets':return reglageObjets();
      case 'logique':return reglageLogique();
    }
  }
  function reglageObjets() {
    const o=jardin.selection();
    let html=aide()+segments('Action','actionObjet',['Placer','Sélectionner']);
    if(!s.actionObjet) {
      return html+select('Prochain objet','objet',jardin.objets)+segments('Série','deuxPoints',['Glisser','Deux points'])+
        curseur('Copies','copies',1,10)+`<div id="courbure" ${s.copies<2?'hidden':''}>${curseur('Courbure','arc',-.6,1.8,.01,' m')}</div>`+profilObjet();
    }
    if(!jardin.contenu.objets.length)return html+'<p>Placez d’abord un objet du catalogue.</p>';
    html+=select('Objets ajoutés','selection',[[-1,'Choisir un objet'],...jardin.contenu.objets.map((v,i)=>[v.id,v.nom||jardin.objets[v.type]+' '+(i+1)])],o?.id??-1);
    if(!o)return html;
    return html+`<label class="champ"><span class="etiquette">Étiquette</span>
      <input id="etiquette" type="text" maxlength="32" value="${echapper(s.nom)}" placeholder="${jardin.objets[o.type]}"></label>`+
      profilObjet()+commande('supprimer','Supprimer cet objet','croix','ligne danger');
  }
  function propriete(type) {
    switch(type) {
      case 0:return segments('Forme de la zone','zone',['Sphère','Boîte'])+curseur('Portée','portee',.1,6,.1,' m')+
        segments('Détection','detection',['Joueur','Étiquette']);
      case 1:return select('Horloge','horloge',['Croissante','Décompte','Boucle','Ping-pong'])+curseur('Durée','duree',.1,60,.1,' s');
      case 2:return curseur('Course verticale du moteur','course',0,5,.01,' m');
      case 3:return segments('Transition de la pose','transition',['Directe','Douce']);
      case 4:return segments('Point de retour','relais',['Proximité','Signal']);
      case 5:return segments('Sortie','sortie',['Cet orbe','Tous les orbes']);
      case 6:return pourcent('Volume du son','volume')+'<p>Le boîtier s’éclaire pour indiquer le signal. Cet essai reste silencieux.</p>';
    }
  }
  function reglageLogique() {
    const doc=jardin.contenu, o=jardin.selection();
    const liste=doc.nodes.map((n,i)=>[n.id,jardin.gadgets[n.type]+' '+(i+1)]);
    let html=aide()+segments('Action','operation',['Ajouter','Sélectionner','Relier',jardin.test()?'Arrêter':'Tester']);
    if(!s.operation)html+=select('Gadget','gadget',jardin.gadgets)+propriete(s.gadget);
    if(s.operation===1) {
      html+=select('Boîtier','selection',[[-1,'Choisir un boîtier'],...liste],o?.id??-1);
      if(o)html+=propriete(o.type)+commande('supprimer','Retirer le boîtier et ses fils','croix','ligne danger');
    }
    if(s.operation===2) {
      html+=select(jardin.source?'Destination':'Source','fil',[[-1,'Choisir un boîtier'],...liste],-1);
      const nom=id=>liste.find(([n])=>n===id)?.[1];
      html+=doc.fils.map(([a,b],i)=>bouton(`data-fil="${i}"`,nom(a)+' → '+nom(b)+icone('croix'),'Retirer le fil '+nom(a)+' → '+nom(b),'ligne')).join('');
    }
    if(s.operation===3) {
      html+=select('Circuit à essayer','exemple',circuits,doc.exemple)+
        [[0,6],[1,2],[3]][doc.exemple].map(propriete).join('')+
        '<p>Changer de circuit remplace les deux boîtiers d’exemple. Les autres gadgets restent en place.</p>';
    }
    return html;
  }

const panneaux = {
    outil:()=>[noms[s.mode],outils()],
    forme:()=>['Forme',grille('forme',jardin.formes)],
    profil:()=>['Texture',grille('profil',textures)],
    couleur:()=>['Couleur',nuancier()],
    mouvement:()=>['Mouvement',`<div class="champ">${mouvements.map((t,i)=>bouton(choix('mouvement',i),icone(iconesEffets[i])+t,t,'ligne')).join('')}</div>`],
    intensite:()=>['Effets',pourcent('Intensité','intensite',10,140)+pourcent('Cycle des couleurs','cycle')],
    objet:()=>['Catalogue',grille('objet',jardin.objets)],
    gadget:()=>['Gadgets',grille('gadget',jardin.gadgets)],
    rayon:()=>['Rayon du pinceau',`<div class="precis">${bouton('data-pas="-1"',icone('moins'),'Réduire le rayon')}
      <input type="text" inputmode="decimal" id="precis" aria-label="Rayon précis" value="${formater(s.rayon)}">
      ${bouton('data-pas="1"',icone('plus'),'Augmenter le rayon')}</div>`+
      taille()+commande('initial','Revenir à 0,46','retour')],
    projet:()=>['Jardin des orbes',
      '<p>Maquette iPad · Les essais en 2D restent dans cet onglet jusqu’au rechargement.</p>'+
      '<p>Choisissez un mode en bas, réglez la palette sur le côté et touchez le jardin. Touchez de nouveau le mode actif ou maintenez son icône pour ouvrir sa fiche.</p>'+
      `<a class="ligne" target="_blank" rel="noopener" href="reperes.html">${icone('zone')}Planche commentée</a>
       <a class="ligne" target="_blank" rel="noopener" href="assets/atelier-ipad.png">${icone('surface')}Image originale</a>`+
      commande('effacer','Effacer mes essais','croix','ligne danger')],
    reglages:()=>['Réglages de l’atelier',
      commande('outil','Réglages de l’outil','curseurs')+
      segments('Côté de la palette','droit',['Gauche','Droite'])+
      commande('pointeur',s.pointeur?'Masquer l’empreinte':'Afficher l’empreinte','zone')+
      commande('conseils',s.conseils?'Masquer les conseils':'Afficher les conseils','goutte')+
      '<p>Échap ferme une fiche. ⌘ Z ou Ctrl Z annule le dernier geste. Maintenez aussi Maj pour le rétablir.</p>']
  };
  function remplir() {
    const haut=['reglages','projet'].includes(panneau);
    const ouverts=Array.from(contenu.querySelectorAll('details[open] summary'),x=>x.textContent);
    const defilement=contenu.scrollTop;
    const [titre,html]=panneaux[panneau]();
    fiche.className='flottant '+(haut?'haut '+panneau:panneau==='outil'?'':'rapide');
    $('titre').textContent=titre;contenu.innerHTML=html;
    for(const d of contenu.querySelectorAll('details'))d.open=ouverts.includes(d.querySelector('summary').textContent);
    contenu.querySelectorAll('input[type=range]').forEach(mettreValeur);
    contenu.querySelectorAll('canvas').forEach(jardin.vignette);
    contenu.scrollTop=defilement;
  }
  function ouvrir(id,appelant=document.activeElement) {
    message('');
    if(!panneau)origine=appelant;
    panneau=id;
    contenu.replaceChildren();fiche.hidden=false;
    actualiser();
    if(appelant?.matches?.(':focus-visible'))$('fermer').focus({preventScroll:true});
  }
  function fermer(focus=false) {
    if(!panneau)return false;
    panneau='';fiche.hidden=true;contenu.replaceChildren();actualiser();
    if(focus) {
      const cible=origine?.isConnected?origine:modes.find(b=>b.dataset.mode===s.mode);
      cible?.focus({preventScroll:true});
    }
    return true;
  }
  const basculer=(id,btn)=>panneau===id?fermer(true):ouvrir(id,btn);
  function changerMode(mode,direct=false) {
    if(mode===s.mode) {
      if(direct)ouvrir('outil');
      else basculer('outil',modes.find(b=>b.dataset.mode===mode));
      return;
    }
    if(jardin.pose){message('Validez ou annulez la pose en cours.');return;}
    fermer();jardin.viderInteraction();
    if(jardin.test())s.operation=0;
    s.mode=mode;
    if(direct)ouvrir('outil');
    else {
      actualiser();
      message(s.conseils?conseil():'');
    }
  }
  function changer(key,value,rapide=false) {
    if(key==='selection'){jardin.choisir(value);return;}
    if(key==='fil'){if(value>=0)jardin.connecter(value);return;}
    if(key==='exemple'){jardin.chargerExemple(value);return;}
    if(['gadget','objet','actionObjet','deuxPoints','operation'].includes(key)){
      if(jardin.pose){message('Validez ou annulez la pose en cours.');return;}
      jardin.viderInteraction();
    }
    if(key==='operation'&&value===3&&jardin.test())value=0;
    if(key==='gadget')s.operation=0;
    if(key==='objet')s.actionObjet=0;
    s[key]=value;
    jardin.modifier(key);
    if(rapide)fermer();
    actualiser();
    if(!panneau&&s.conseils)message(conseil(),1800);
  }
  function reglerRayon(v) {
    const n=Number(String(v).replace(',','.'));
    if(Number.isFinite(n)&&String(v).trim())s.rayon=Math.max(.01,Math.min(2.2,Math.round(n*100)/100));
    synchroniserRayon();jardin.rafraichir();
  }
  function action(id) {
    if(id==='outil'){ouvrir('outil');return;}
    if(id==='effacer'){fermer();s.operation=0;jardin.effacer();message('Essais effacés · Annuler pour les retrouver');return;}
    if(id==='supprimer'){fermer();jardin.supprimer();message('Élément retiré');return;}
    if(id==='initial'){reglerRayon(.46);return;}
    if(id==='goutte'){if(melange.length===7)melange.shift();melange.push(s.couleur);}
    if(id==='vider')melange.length=0;
    if(id==='melanger'&&melange.length) {
      s.couleur='#'+[1,3,5].map(i=>Math.round(melange.reduce((som,c)=>som+parseInt(c.slice(i,i+2),16),0)/melange.length)
        .toString(16).padStart(2,'0')).join('');
    }
    if(['pause','conseils','pointeur'].includes(id))s[id]=!s[id];
    actualiser();
    if(id==='pause'&&!panneau)message(s.pause?'Effets en pause':'Effets en lecture');
  }
  function raccourcis(e) {
    const b=e.target.closest('button');
    if(!b)return;
    const d=b.dataset;
    const railActif=palette.contains(b), rapide=railActif||(panneau!=='outil'&&panneau!=='reglages');
    const clavier=b.matches(':focus-visible');
    const parent=railActif?palette:contenu;
    const rang=Array.from(parent.querySelectorAll('button')).indexOf(b);
    if(d.menu) {basculer(d.menu,b);return;}
    if(d.action)action(d.action);
    if(d.cle)changer(d.cle,Number(d.choix),rapide);
    if(d.canal!==undefined)changer('canaux',s.canaux^(1<<Number(d.canal)),railActif&&panneau!=='outil');
    if(d.pigment)changer('couleur',d.pigment,rapide);
    if(d.pas)reglerRayon(s.rayon+Number(d.pas)*.01);
    if(d.fil)jardin.retirerFil(Number(d.fil));
    if(clavier&&!b.isConnected){
      const suivant=parent.querySelectorAll('button')[rang]||modes.find(el=>el.dataset.mode===s.mode);
      suivant.focus({preventScroll:true});
    }
  }
  palette.addEventListener('click',raccourcis);
  contenu.addEventListener('click',raccourcis);
  contenu.addEventListener('input',e=>{
    const el=e.target;
    if(!el.dataset.param)return;
    s[el.dataset.param]=el.valueAsNumber;
    mettreValeur(el);
    if($('courbure'))$('courbure').hidden=s.copies===1;
    if(el.dataset.param==='rayon')synchroniserRayon();
    jardin.rafraichir();
  });
  contenu.addEventListener('change',e=>{
    const el=e.target;
    if(el.dataset.liste)changer(el.dataset.liste,Number(el.value));
    if(el.dataset.param){jardin.modifier(el.dataset.param);rail();jardin.rafraichir();}
    if(el.type==='color')changer('couleur',el.value,panneau==='couleur');
    if(el.id==='precis'){reglerRayon(el.value);el.value=formater(s.rayon);}
    if(el.id==='etiquette'){s.nom=el.value.trim();jardin.modifier('nom');jardin.rafraichir();}
  });
  contenu.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.type==='text')e.target.blur();});
  rayon.addEventListener('input',()=>{
    const v=rayon.valueAsNumber;
    reglerRayon(v<=25 ? .01+v*.07/25 : v<=50 ? .08+(v-25)*.38/25 : .46+(v-50)*1.74/50);
  });
  rayon.addEventListener('keydown',e=>{
    const pas=e.shiftKey ? .1 : .01;
    const cibles={ArrowUp:s.rayon+pas,ArrowRight:s.rayon+pas,ArrowDown:s.rayon-pas,ArrowLeft:s.rayon-pas,
      PageUp:s.rayon+.1,PageDown:s.rayon-.1,Home:.01,End:2.2};
    if(!Object.hasOwn(cibles,e.key))return;
    e.preventDefault();
    reglerRayon(cibles[e.key]);
  });
  $('valeur').onclick=e=>basculer('rayon',e.currentTarget);
  $('couleur').onclick=e=>basculer('couleur',e.currentTarget);
  $('compact').onclick=e=>basculer('outil',e.currentTarget);
  $('fermer').onclick=()=>fermer(true);
  $('projet').onclick=e=>basculer('projet',e.currentTarget);
  $('reglages').onclick=e=>basculer('reglages',e.currentTarget);
  $('annuler').onclick=()=>{fermer();jardin.naviguer(false);};
  $('retablir').onclick=()=>{fermer();jardin.naviguer(true);};
  $('jouer').onclick=()=>{
    if(jardin.pose){message('Validez ou annulez la pose en cours.');return;}
    fermer();jardin.viderInteraction();
    if(jardin.test())s.operation=0;
    s.jeu=!s.jeu;
    actualiser();
    message(s.jeu?'Aperçu du jardin · Éditer pour revenir aux outils':'');
  };
  for(const bouton of modes) {
    let timer,depart,ignore=false;
    const annuler=()=>{clearTimeout(timer);depart=null;};
    bouton.addEventListener('pointerdown',e=>{
      if(e.button!==0||!e.isPrimary)return;
      annuler();ignore=false;
      depart={x:e.clientX,y:e.clientY};
      timer=setTimeout(()=>{ignore=true;changerMode(bouton.dataset.mode,true);annuler();},420);
    });
    bouton.addEventListener('pointermove',e=>{
      if(depart&&Math.hypot(e.clientX-depart.x,e.clientY-depart.y)>8)annuler();
    });
    bouton.addEventListener('pointerup',e=>{
      const r=bouton.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)ignore=true;
      annuler();
    });
    bouton.addEventListener('pointercancel',annuler);
    bouton.addEventListener('pointerleave',annuler);
    bouton.addEventListener('contextmenu',e=>e.preventDefault());
    bouton.addEventListener('click',e=>{
      if(!ignore||!e.detail)changerMode(bouton.dataset.mode);
      ignore=false;
    });
  }
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(!fermer(true)){
        if(actionBandeau)actionBandeau();
        else if(s.jeu)$('jouer').click();
        else if(jardin.test())changer('operation',0,true);
      }
    }
    if(e.target.matches('input,select,textarea')||s.jeu)return;
    if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();
      $(e.shiftKey?'retablir':'annuler').click();
    }
  });
  actualiser();
})();
