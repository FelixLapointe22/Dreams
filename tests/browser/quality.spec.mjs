import { test, expect } from '@playwright/test';
import { openFixture, exportProject } from './project.mjs';
import { BLANK_STUDIO } from '../../src/catalog/scenes/blankStudio.ts';
import { createGadget } from '../../src/logic/logicTypes.ts';
import { riverbank } from '../../src/catalog/riverbank.ts';
import { scenePrimitive } from '../../src/catalog/primitives.ts';

test.use({ viewport: { width: 1280, height: 720 } });

const cube = {
  ...BLANK_STUDIO, version: 4, name: 'Socle',
  atmosphere: { ...BLANK_STUDIO.atmosphere, sunIntensity: 0, ambient: 1, fogDensity: 0 },
  view: { position: [1.4, 1.22, 2.5], target: [0,.25,0], far: 100 },
  sculptEdits: [scenePrimitive('socle', 'box', 'add', [0,.5,0], Array(3).fill(.5/.82), [.54,.39,.24])],
};

test('socle sans éclairage direct', async ({ page }, info) => {
  await openFixture(page,cube);
  await page.waitForTimeout(850);
  await page.screenshot({ path: info.outputPath('socle.png') });
  expect(await page.pageErrors()).toEqual([]);
});

test('profondeur, halo, plan et brume partagent le rendu de scène', async ({ page }, info) => {
  const errors = [];
  page.on('console', message => {
    if (/Shader Error|VALIDATE_STATUS|GL_INVALID|Rendu réduit|GLSL|WebGL.*Error/i.test(message.text())) errors.push(message.text());
  });
  await openFixture(page, { ...cube, version: 5, requiredCapabilities: ['plans','image','fog'], visuals: {
    plans: [{ ...cube.view, id: 'p', name: 'Plan 1', fov: 41, focus: { enabled: true, distance: 2, blur: .25 } }],
    opening: 'p', contact: { strength: .4, radius: .25 },
    grade: { exposure: .3, temperature: 12, saturation: .9, contrast: 1.05, highlights: .2 },
    bloom: { intensity: .3, extent: .03, threshold: .75 },
    fog: [{ id:'f', name:'Brume', shape:'box', size:[3,1,3], position:[0,.5,0], rotation:[0,0,0],
      density:.2, fade:.3, color:'#abcdee', source:'sun', scatter:.3 }],
  }});
  await page.waitForTimeout(850);
  await page.screenshot({path:info.outputPath('image.png')});
  expect(errors).toEqual([]);
  expect(await page.pageErrors()).toEqual([]);
});

async function tool(page,section,id) {
  await page.locator('#settings-btn').click();
  await page.locator('#all-settings').click();
  const box = page.locator('#'+section);
  if (!await box.evaluate(el=>el.open)) await box.locator('summary').first().click();
  await page.locator('#'+id).click();
}
test('une marque de surface se sérialise et disparaît en une annulation',async({page})=>{
  await openFixture(page,cube);
  const coat = page.locator('#mode-coat-btn');
  await coat.click();
  await coat.click();
  await page.locator('#coat-scope').selectOption('zone');
  await page.locator('#close-sheet').click();
  await page.mouse.move(580,330);
  await page.mouse.down();
  await page.mouse.move(683,335,{steps:6});
  await page.mouse.up();
  await expect(page.locator('#undo-btn')).toBeEnabled();
  const file = await exportProject(page);
  expect(file.version).toBe(5);
  expect(file.surfaceStrokes).toHaveLength(1);
  expect(file.surfaceStrokes[0].samples[0].anchor).toBe('socle');
  await page.locator('#undo-btn').click();
  expect((await exportProject(page)).version).toBe(4);
  expect(await page.pageErrors()).toEqual([]);
});

test('réglage provisoire, comparaison et annulation de scène', async({page})=>{
  await openFixture(page,cube);
  await tool(page,'image-settings','image-grade');
  await page.locator('#slider-exposure').press('ArrowRight');
  await page.locator('#image-compare').press('Space');
  await page.locator('#image-cancel').click();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  await tool(page,'atmosphere-popover','image-contact');
  await page.locator('#effect-enabled').click();
  await page.locator('#image-apply').click();
  expect((await exportProject(page)).visuals.contact).toEqual({strength:.35,radius:.25});
  await page.locator('#undo-btn').click();
  expect((await exportProject(page)).version).toBe(4);
  expect(await page.pageErrors()).toEqual([]);
});

test('plans, mise au point et brume se placent sur la surface visible',async({page})=>{
  await openFixture(page,cube);
  await tool(page,'camera-settings','camera-plans');
  await page.locator('#plan-add').click();
  await page.locator('#slider-plan-fov').press('ArrowRight');
  await page.locator('#plan-focus').click();
  await page.locator('#pick-focus').click();
  await page.mouse.click(640,310);
  await page.locator('#image-apply').click();
  await tool(page,'camera-settings','camera-plans');
  await page.locator('.qv-card').getByText('Mise au point',{exact:true}).click();
  await page.locator('#slider-focus-blur').press('End');
  await page.locator('#image-cancel').click();
  await page.getByText('Utiliser à l’ouverture',{exact:true}).click();
  await tool(page,'atmosphere-popover','image-fog');
  await page.locator('#fog-add').click();
  await page.mouse.click(640,310);
  await expect(page.locator('#slider-fog-opacity')).toBeVisible();
  await page.locator('#image-apply').click();
  const {visuals} = await exportProject(page);
  expect(visuals.plans[0].focus.distance).toBeLessThan(2.8);
  expect(visuals.plans[0].focus.blur).toBe(.25);
  expect(visuals.plans[0].fov).toBe(47);
  expect(visuals.plans[0].id).toBe(visuals.opening);
  expect(visuals.fog[0].size).toEqual([4,.6,4]);
  expect(await page.pageErrors()).toEqual([]);
});

test('l’ambiance modifie la scène en une fois et préserve les lumières',async({page})=>{
  await openFixture(page,cube);
  await tool(page,'atmosphere-popover','image-moods');
  await page.locator('[data-mood=copper]').click();
  await page.locator('#image-apply').click();
  const file = await exportProject(page);
  expect(file.atmosphere.sunAzimuth).toBe(264);
  expect(file.visuals.grade.temperature).toBe(12);
  expect(file.logic.gadgets).toEqual([]);
  await page.locator('#undo-btn').click();
  expect((await exportProject(page)).version).toBe(4);
  expect(await page.pageErrors()).toEqual([]);
});

test('Nuit des veilleuses transfère le rebond sans déplacer la caméra ni les lampes',async({page})=>{
  const lamp = createGadget('light',[0,2,-1],'');
  await openFixture(page,{ ...cube, logic:{gadgets:[lamp],wires:[]} });
  const before = await exportProject(page);
  await tool(page,'atmosphere-popover','image-moods');
  const night = page.locator('[data-mood=foret-des-veilleuses]');
  await expect(night).toContainText('Nuit des veilleuses');
  await night.click();
  await page.locator('#mood-original').click();
  await page.locator('#mood-original').click();
  await page.locator('#image-apply').click();
  const after = await exportProject(page);
  expect(after.atmosphere.theme).toBe('biolum');
  expect(after.atmosphere.windStrength).toBe(before.atmosphere.windStrength);
  expect(after.visuals.bounce).toEqual({strength:.45,radius:1.85});
  expect(after.visuals.fog).toBeUndefined();
  expect(after.visuals.plans).toBeUndefined();
  expect(after.logic).toEqual(before.logic);
  await page.locator('#undo-btn').click();
  const undone = await exportProject(page);
  expect(undone.atmosphere).toEqual(before.atmosphere);
  expect(undone.visuals).toEqual(before.visuals);
  expect(await page.pageErrors()).toEqual([]);
});

test('collection hors ligne et recherche avec accents',async({page})=>{
  await openFixture(page,cube);
  await page.locator('#mode-assembly-btn').click();
  await page.locator('#catalog-btn').click();
  await page.locator('#collections summary').click();
  await page.locator('#oasis-open').click();
  await expect(page.locator('[data-oasis]')).toHaveCount(12);
  await page.locator('#oasis-kit input').fill('erodee');
  await expect(page.locator('[data-oasis]')).toHaveCount(1);
  await page.locator('[data-oasis=slab]').click();
  await page.locator('#oasis-place').click();
  await page.mouse.click(800,490);
  const file = await exportProject(page);
  expect(file.objects).toHaveLength(1);
  expect(file.objects[0].id).toBe('object-oasis-slab');
  expect(file.clones.at(-1).blueprintId).toBe(file.objects[0].id);
  expect(await page.pageErrors()).toEqual([]);
});

test('une lampe ponctuelle conserve son décalage local et sa douceur après déliaison et annulation', async ({page})=>{
  const lamp={...createGadget('light',[.5,2,-1],''),type:'point'};
  await openFixture(page,{...cube,logic:{gadgets:[lamp],wires:[]}});
  const lights=()=>tool(page,'atmosphere-popover','scene-lights');
  await lights();
  await page.locator('#lamp-follow').selectOption('ground');
  await page.locator('#lamp-link').click();
  await page.locator('#slider-lamp-shadowSoftness').fill('0.42');
  await page.locator('#light-pose summary').click();
  const y=page.locator('#light-pose input[type=number]').nth(1);
  await y.fill('1.75');
  await y.blur();
  await expect(page.locator('#light-link')).toContainText('Monde');
  await page.locator('#lamp-unlink').click();
  await page.locator('#close-sheet').click();
  const free=(await exportProject(page)).logic.gadgets[0];
  expect(free.position).toEqual([.5,1.75,-1]);
  expect(free.link).toBeUndefined();
  await page.locator('#undo-btn').click();
  const scene=await exportProject(page);
  expect(scene.requiredCapabilities).toContain('lighting');
  expect(scene.logic.gadgets[0]).toMatchObject({
    position:free.position,shadowSoftness:.42,link:{cloneId:'ground',offset:free.position},
  });
  await openFixture(page,scene);
  await lights();
  await expect(page.locator('#lamp-unlink')).toBeVisible();
  await expect(page.locator('#slider-lamp-shadowSoftness')).toHaveValue('0.42');
  expect(await page.pageErrors()).toEqual([]);
});

test('changer de profil et doser le relief reste compatible avec les ombres', async ({page})=>{
  const errors=[];
  page.on('console',message=>{if(/Shader Error|INVALID_OPERATION|INVALID_FRAMEBUFFER|GLSL/.test(message.text())) errors.push(message.text());});
  const recipe={mix:.3,secondary:9,impasto:.7,value:.1,size:.1,seed:8};
  const sculptEdits=[6,7,8,9].map((profile,i)=>({...cube.sculptEdits[0],id:'p'+i,position:[i-.9,.3,0],
    scale:[.36,.36,.36],profile,recipe}));
  await openFixture(page,{...cube,sculptEdits,version:5,requiredCapabilities:['textures','lighting'],
    atmosphere:{...cube.atmosphere,sunIntensity:1,sunShadows:true,shadowSoftness:.45}});
  const saved=await exportProject(page);
  expect(saved.sculptEdits[1].recipe).toEqual(recipe);
  expect(errors).toEqual([]);
  expect(await page.pageErrors()).toEqual([]);
});

test('la boule et le ruban prévisualisent la recette sans ajouter de points ni d’historique',async({page},info)=>{
  await openFixture(page,cube);
  await page.locator('#mode-sculpt-btn').click();
  const panel=page.locator('#section-style-flecks');
  if (!await panel.isVisible()) await page.locator('#mode-sculpt-btn').click();
  if (!await panel.evaluate(e=>e.open)) await panel.locator('summary').click();
  await page.locator('#style-profile').selectOption('7');
  await page.locator('#recipe-secondary').selectOption('8');
  await page.locator('#slider-impasto').fill('0.75');
  const canvas=page.locator('#recipe-preview');
  await canvas.scrollIntoViewIfNeeded();
  const pixels=()=>canvas.evaluate(c=>c.toDataURL());
  await expect.poll(async()=> (await pixels()).length).toBeGreaterThan(12000);
  await page.waitForTimeout(200);
  const original=await pixels();
  await canvas.screenshot({path:info.outputPath('matiere.png')});
  await page.locator('#recipe-redistribute').click();
  await canvas.scrollIntoViewIfNeeded();
  await expect.poll(pixels).not.toBe(original);
  await page.getByText('Annuler la redistribution',{exact:true}).click();
  await canvas.scrollIntoViewIfNeeded();
  await expect.poll(pixels).toBe(original);
  await page.locator('#close-sheet').click();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect((await exportProject(page)).version).toBe(4);
  expect(await page.pageErrors()).toEqual([]);
});

test('préserver les arêtes publie une seule projection et se rétablit après annulation',async({page})=>{
  await openFixture(page,cube);
  await page.locator('#mode-sculpt-btn').click();
  await page.locator('#preserve-edges').click();
  await expect(page.locator('#slider-edge-strength')).toBeVisible();
  await page.locator('#close-sheet').click();
  expect((await exportProject(page)).edges).toEqual({strength:.6,angle:40});
  await page.locator('#undo-btn').click();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect((await exportProject(page)).version).toBe(4);
  await page.locator('#redo-btn').click();
  expect((await exportProject(page)).edges).toEqual({strength:.6,angle:40});
  expect(await page.pageErrors()).toEqual([]);
});

test('une bibliothèque d’ambiances incompatible préserve la scène et les cartes intégrées',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('splatshaper-moods',JSON.stringify({version:42,items:[]})));
  await openFixture(page,cube);
  await tool(page,'atmosphere-popover','image-moods');
  await expect(page.locator('#quality-panel')).toContainText('Bibliothèque locale incompatible');
  await page.locator('[data-mood=dusk]').click();
  await page.locator('#mood-original').click();
  await page.locator('#image-cancel').click();
  await expect(page.locator('#undo-btn')).toBeDisabled();
  expect((await exportProject(page)).version).toBe(4);
  expect(await page.pageErrors()).toEqual([]);
});

test('retirer les marques d’une copie sans modifier la voisine ni le modèle',async({page})=>{
  const model=riverbank('slab');
  const surfaceStrokes=[{id:'marque',action:'apply',values:{roughness:.12},hardness:1,
    samples:[{anchor:'Socle',strength:1,radius:.25,position:[0,.259,0],normal:[0,1,0]}]}];
  const copies=[0,1].map(i=>({...BLANK_STUDIO.clones[0],blueprintId:model.id,
    id:'dalle-'+i,position:[i*1.9,0,0],surfaceStrokes}));
  await openFixture(page,{...cube,version:5,requiredCapabilities:['surface'],sculptEdits:[],
    objects:[model],clones:copies});
  await page.locator('#mode-coat-btn').click();
  await page.locator('#mode-coat-btn').click();
  await page.locator('#coat-scope').selectOption('zone');
  await page.locator('#zone-copy').selectOption('dalle-1');
  await page.locator('#zone-clear-copy').click();
  await page.locator('#decision-dialog [value=accept]').click();
  await page.locator('#close-sheet').click();
  const file=await exportProject(page);
  expect(file.objects[0].surfaceStrokes).toBeUndefined();
  expect(file.clones[0].surfaceStrokes).toEqual(surfaceStrokes);
  expect(file.clones[1].surfaceStrokes).toBeUndefined();
  await page.locator('#undo-btn').click();
  expect((await exportProject(page)).clones[1].surfaceStrokes).toEqual(surfaceStrokes);
  expect(await page.pageErrors()).toEqual([]);
});
