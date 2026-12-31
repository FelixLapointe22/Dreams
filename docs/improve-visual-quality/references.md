[Retour au dossier](README.md) · [Matière locale](01-matiere-locale.md) · [Recette](recette.md)

# Repères visuels et mesure de départ

La démo [La pyramide du Soleil](../../src/catalog/scenes/pyramid.ts) fournit une scène complexe déjà disponible. Les trois images ci-dessous sont des captures web de SplatShaper à la révision `97aa8f0`, en profil Classique à 1 280 × 720. Elles illustrent la direction artistique. Les comparaisons au pixel près utilisent les captures sans perte décrites dans la [recette](recette.md).

## A · Désert

![La scène d’origine. L’allée et les gardiens mènent au portail. La façade ocre est proche des dunes en luminosité.](assets/01-pyramide.jpg)

**À conserver.** Les deux gardiens se détachent sur le chemin. Le bleu du portail tranche sur la pierre. **À examiner.** Les socles, les raccords avec le sable, le contraste des joints et les folioles très fines à gauche.

## B · Contre-jour

![Le soleil se couche derrière les gradins, la face avant devient sombre et les flammes du couloir sont visibles.](assets/02-crepuscule.jpg)

**À conserver.** La ligne des gradins découpe le disque solaire. Les braseros donnent une direction. **À examiner.** Le revers des feuilles, les pierres sombres au sol et la perte de relief sur les marches. L’image B sert à distinguer l’effet du ciel de celui de la lampe ajoutée en C.

## C · Portail éclairé

![Au même crépuscule, le disque ailé, le linteau et les marches reçoivent la lumière d’une lampe ambrée.](assets/03-soleil-aile.jpg)

**À conserver.** Le médaillon attire l’œil et les premières marches redeviennent lisibles. **À examiner.** L’oasis reste très vive. Pour un parcours vers la porte, vérifier avec une personne qui découvre la scène où elle souhaite aller en premier. Ne pas déduire la lisibilité à hauteur du pantin de cette seule vue.

## Refaire les trois prises dans l’atelier actuel

1. Ouvrir la démo depuis la Galerie. Conserver la caméra initiale à `[0, 6.4, 43]`, la cible `[0, 5.64, 2.2]`, le plan lointain à 180 et le champ de 46° en paysage. Désactiver l’éclairage de travail. Attendre la fin du calcul et des cartes d’ombres.
2. Garder la vue initiale pour A, puis ouvrir **Réglages → Ciel et lumière** et saisir les valeurs de B. Les libellés désignent des paramètres distincts. L’ambiance **Crépuscule** seule ne reproduit pas la vue.
3. Dans une copie de B, ajouter une **Lampe** depuis **Lumières**. Régler sa position, sa couleur et sa portée selon la ligne sous le tableau. Fermer les panneaux, garder le même cadrage et comparer B à C.
4. Enregistrer sous un autre nom ou exporter la copie JSON. Les deux variantes conservent les volumes, les dix dalles, les cinq sources existantes et les circuits. Les feuilles et les flammes peuvent bouger entre les JPEG.

| Paramètre | A · Désert | B · Contre-jour | C · Portail |
| --- | --- | --- | --- |
| Thème | Désert | Crépuscule | Crépuscule |
| Lumière ambiante | 99 % | 66 % | 66 % |
| Direction et hauteur | 151° et 26° | 264° et 10° | 264° et 10° |
| Intensité du soleil | 137 % | 115 % | 115 % |
| Ombres du soleil | Oui | Oui | Oui |
| Brume | 21,1 % dans la source, 21 % affichés | 32 % | 32 % |
| Vent | 44 % | 44 % | 44 % |
| Lampes et spots | 5 | 5 | 6 |

**Lampe de C.** Source ponctuelle activée à `[0, 4.55, 16.75]`, couleur `#ffad64`, intensité 3,9, portée 7,6 m, ombres désactivées, sans fil. Le disque est l’exemplaire `soleil` du [fronton](../../src/catalog/pyramid/portal.ts). La lampe de cette capture est indépendante. [QV-07](07-lampe-liee.md) décrit comment la lier.

### Générer les trois fichiers importables

Depuis la racine, après installation des dépendances, ce bloc crée un dossier temporaire distinct et affiche son chemin. Chaque variante possède sa propre identité de remix. Le script vérifie la relecture, la vue, les exemplaires, le ciel et le nombre de lampes. Ouvrir les fichiers via **Galerie → Importer**. Aucun projet de la bibliothèque n’est écrit par la commande.

```sh
node --experimental-strip-types --input-type=module - <<'JS'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deepStrictEqual, strictEqual } from 'node:assert'
import { PYRAMID } from './src/catalog/scenes/pyramid.ts'
import { SceneProject } from './src/editor/sceneProject.ts'
import { parseScene, serializeScene, remix } from './src/io/sceneFile.ts'

const directory = mkdtempSync(join(tmpdir(), 'pyramide-qv-'))
const project = new SceneProject()
project.load(PYRAMID)
const base = project.document({ graph: PYRAMID.logic })
for (const variant of ['A', 'B', 'C']) {
  const doc = structuredClone(base)
  doc.genealogy = remix(base.genealogy)
  doc.id = doc.genealogy.id
  doc.name = 'Pyramide · ' + variant
  if (variant !== 'A') Object.assign(doc.atmosphere, {
    theme: 'dusk', ambient: 0.66, sunAzimuth: 264, sunElevation: 10,
    sunIntensity: 1.15, fogDensity: 0.32, windStrength: 0.44, sunShadows: true
  })
  if (variant === 'C') doc.logic.gadgets.push({
    id: 'lueur-du-disque', kind: 'light', type: 'point', enabled: true,
    position: [0, 4.55, 16.75], color: '#ffad64', intensity: 3.9, range: 7.6,
    combine: 'overwrite', yaw: 0, pitch: 0, angle: 90, softness: 0.5,
    pattern: 'plain', shadows: false, invert: false
  })
  const json = serializeScene(doc)
  const opened = parseScene(json)
  deepStrictEqual(opened.view, base.view)
  deepStrictEqual(opened.clones, base.clones)
  deepStrictEqual(opened.atmosphere, doc.atmosphere)
  strictEqual(opened.logic.gadgets.filter(g => g.kind === 'light').length,
    variant === 'C' ? 6 : 5)
  writeFileSync(join(directory, variant + '.json'), json)
}
console.log(directory)
JS
```

Pour une comparaison stricte entre deux rendus, réutiliser les mêmes fichiers générés une seule fois. D’un environnement JavaScript à l’autre, les coordonnées procédurales peuvent différer dans les dernières décimales. Les réglages artistiques de B et C sont ceux des captures.

## D · Éprouvette de calcaire

Le test isole la première primitive de [Dalle du parvis](../../src/catalog/pyramid/avenue.ts). Il utilise volontairement la précision **1×**, sans les deux bandes de bord, sans transformation de copie. Le modèle complet de la démo est à **0,65×**. Les comptes de cette expérience ne sont donc pas ceux de la dalle placée.

Depuis la racine du dépôt, avec les dépendances installées et la version de Node utilisée par les tests, exécuter ce témoin en mémoire. Il appelle la retouche de forme d’origine. Pour comparer le futur outil **Zone**, reprendre la même forme et changer seulement l’opération appliquée.

```sh
node --experimental-strip-types --input-type=module - <<'JS'
import { Vector3 } from 'three'
import { PYRAMID } from './src/catalog/scenes/pyramid.ts'
import { SdfEngine } from './src/sdf/sdfEngine.ts'
import { Field, SPLAT_STRIDE } from './src/splats/layout.ts'
const field = new SdfEngine()
const model = PYRAMID.objects.find(o => o.id === 'object-sun-path')
const slab = model.sculptEdits.find(p => p.id === 'Calcaire')
field.setPrimitives([slab], 1)
const hit = new Vector3(0.72, 0.027, 0)
const radius = 0.10
const channels = {applyTint:false, applyFinish:true, applyStyle:false}
const target = {...slab, roughness:0.23}
field.applyCoatToPrimitives(hit, radius, channels, target, 0.52, 1)
const counts = {total:0, inside:0, changed:0, outsideChanged:0}
const p = new Vector3()
for (const {data,count} of field.getBrickChunks()) {
  for (let i = 0; i < count * SPLAT_STRIDE; i += SPLAT_STRIDE) {
    const inside = p.fromArray(data,i).distanceTo(hit) <= radius
    const changed = Math.abs(data[i + Field.roughness] - slab.roughness) > 1e-5
    counts.total++
    if (inside) counts.inside++
    if (changed) counts.changed++
    if (changed && !inside) counts.outsideChanged++
  }
}
console.log(counts)
JS
```

| Mesure | Forme entière, observé | Zone, cible proposée |
| --- | --- | --- |
| Points de la forme | 3 324 | Identique à la référence du même moteur |
| Centres à 10 cm ou moins | 20 | Identique avant et après le geste |
| Rugosités modifiées | 3 324 | Au moins une, au plus le nombre de centres admissibles |
| Centres modifiés hors rayon | 3 304 | **0** |

Comparer les champs de matière avant rendu. La projection d’une touche peut dépasser légèrement la limite de son centre. Un reflet qui dépasse de quelques pixels ne démontre pas à lui seul une fuite de matière. Conserver aussi une capture rapprochée pour juger la transition.

## E · Copie décalée du pivot

Sur la démo entière, le dessus de `parvis-0` passe à `y = -0.005 + 0.027 × 1.903`. Avec un rayon de 0,10 m, tester la matière seule au centre puis une couleur à 1,35 m du pivot sur X et enfin au centre. Le chemin actuel de [coatDab](../../src/editor/tools/brushDabs.ts) ignore la matière de la copie et le point décalé. Au centre, la teinte globale passe de 0 à 0,35. [QV-02](02-copies-liees.md) conserve l’action globale volontaire et donne un résultat local aux deux autres gestes.

## Source des comparaisons

Les vues A à C montrent le moteur de ce dépôt. Pour comparer la hiérarchie lumineuse avec une œuvre faite dans Dreams, observer le personnage de [Time Moves Slow](https://docs.indreams.me/fr/impsider/dreamview/best-art-and-animation-dreams#time_moves_slow) au pied du puits de lumière. La silhouette reste lisible parmi les détails du feuillage. C’est le critère à transposer aux gardiens.
