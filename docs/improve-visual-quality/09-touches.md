[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-09 · Mélanger des touches et régler l’empâtement

**Story à réaliser · P1 · Étape B · Web et iPad**
Prérequis fonctionnels — [QV-01](01-matiere-locale.md) et [QV-03](03-retouche-traits.md)

> Quand je peins un bloc de grès, je veux mêler un peu de brosse sèche à la gouache et sentir les stries accrocher la lumière. Je veux retrouver exactement les mêmes marques demain.

## Planche témoin

Sur trois dalles de même taille et du même pigment, conserver le fini mat. La première reste en Gouache. La deuxième reçoit 30 % de Brosse sèche. Sur la troisième, ajouter 60 % d’empâtement. Orienter le soleil de gauche à droite, puis de droite à gauche. Le mélange rompt la répétition. Les crêtes changent de côté éclairé avec la source.

Les [cinq profils actuels](../../src/types.ts) couvrent Velours, Gouache, Brins, Mosaïque et Nuage. **Épaisseur** modifie la taille et parfois la densité. **Relief** fait varier l’inclinaison. L’empâtement proposé décrit le modelé de la surface à l’intérieur de chaque touche et agit sur son éclairage.

## Palette à livrer

| Nouveau profil proposé | Contour et lumière | Usage et écueil à vérifier |
| --- | --- | --- |
| Hachures | Petites traces parallèles de longueurs inégales, centre plus opaque | Pierre gravée. Les lignes doivent se fondre à distance sans moiré. |
| Fibres | Faisceau souple aux bouts effilés, direction dominante lisible | Écorce, paille et feuilles. Distinguer le faisceau du Brin unique. |
| Écailles | Bord arrondi d’un côté, pointe courte de l’autre, crête courbe | Tuile ou plume. L’éclairage doit révéler le sens sans trait noir tracé. |
| Brosse sèche | Cœur continu, bords irréguliers et quelques manques longitudinaux | Grès et pigment usé. Éviter une grille de trous sur un aplat. |

Préparer pour chaque profil une miniature dans la palette et un échantillon rendu sur une boule et sur un ruban. Garder les quatre motifs originaux dans les ressources locales ou leur code de génération.

## Parcours

1. Ouvrir **Texture** dans **Modeler**, **Peindre** ou **Teinter → Zone**. Choisir **Base**, puis **Seconde touche**. Sans seconde touche, masquer le dosage et retrouver les profils simples.
2. Régler **Mélange** entre 0 et 100 %, proposé à 30 % lors du choix du second profil. À 0 %, tous les centres utilisent la base. À 100 %, tous utilisent le second profil. Deux profils identiques se comportent comme un seul.
3. Sous **Variations**, proposer **Taille** de 0 à ±25 % et **Valeur du pigment** de 0 à ±12 %, toutes deux à zéro. Les variations se répartissent autour de la valeur de base et respectent les bornes de la matière.
4. Régler **Empâtement** entre 0 et 100 %, à zéro par défaut. Vérifier l’effet dans l’aperçu éclairé. À zéro, garder le modelé existant du profil. À pleine force, renforcer les crêtes sans déformer les contours du volume ou les collisions.
5. **Redistribuer** change la graine de cette recette et prévisualise une autre répartition. Annuler retrouve la graine précédente. Un changement de brosse sans dépôt ne modifie jamais la création. Une retouche locale conserve les autres canaux.

## Choix d’implémentation

- Attribuer des identifiants stables, par exemple 6 à 9. Le [profil 5](../../src/splats/layout.ts) est réservé aux scans. Préserver les valeurs négatives des chemins rapides du shader. Revoir les accès par indice direct dans [la palette](../../src/ui/brushPanel.ts), le [schéma](../../src/io/sceneSchema.ts), les [vignettes](../../src/ui/thumbnails.ts) et les tables de dimensions.
- Pour chaque centre, comparer une valeur déterministe entre 0 et 1 à la proportion demandée. Utiliser l’identité du geste, sa graine et un repère local stable. Ne pas dépendre du rang de tri, du numéro d’image ou du nombre d’objets chargés. En passant de 30 à 40 %, garder les 30 % déjà choisis.
- Séparer la graine de choix, la variation de taille et la phase du mouvement. Préserver l’orientation du [peigne](08-peigne.md) quand il est disponible. Une copie partage la distribution tant que sa propre recette reste vide.
- Résoudre un profil unique par centre dans [SurfaceBrick](../../src/sdf/surfaceBrick.ts) et [paintSplats](../../src/splats/paintSplats.ts). Ajouter les contours et les perturbations de normale dans [le shader](../../src/splats/shaders/splat.ts). Filtrer les détails sous le pixel. Prévoir le passage facultatif du paramètre d’empâtement sans écraser une donnée existante.
- Vérifier l’enveloppe du profil maximal dans les bornes de visibilité, les ombres et la profondeur utile. Un changement d’empâtement seul laisse la couverture intacte. PLY et SPLAT conservent les axes et couleurs résolus selon les [limites communes](contrats.md).

## Critères d’acceptation

- [ ] **09-A · Identifiants.** Charger anciens profils et scan ensemble, sélectionner chacun des quatre nouveaux profils, puis réouvrir. Les dix cas de surface restent distincts. Une valeur inconnue est signalée.
- [ ] **09-B · Répartition.** Sur 10 000 centres témoins, vérifier strictement les extrêmes et viser 27 à 33 % pour une consigne de 30 %. À 40 %, aucun des centres déjà secondaires ne revient à la base.
- [ ] **09-C · Stabilité.** Ordonner les objets autrement, tourner la caméra, annuler une redistribution et recharger. À géométrie identique, le tableau des choix par centre reste identique.
- [ ] **09-D · Empâtement.** Les deux directions de soleil révèlent des crêtes opposées. Nombre de points, alpha de couverture, positions et silhouettes restent identiques quand ce seul curseur change.
- [ ] **09-E · Lisibilité.** Comparer les quatre motifs de près, à mi-distance et sur une vignette 640 × 400. Aucun clignotement en reculant. Aucun rectangle de découpe au bord du champ.
- [ ] **09-F · Coût et historique.** Une marque de mélange ne duplique aucun point. Mesurer le coût en jeu et en atelier. La gomme locale, l’annulation et le retour aux valeurs neutres restaurent la recette de départ.

**Tests à étendre** — [finitions](../../tests/browser/finishes.spec.mjs), [scans](../../tests/browser/scans.spec.mjs), [rendu](../../tests/rendering.test.mjs), [fichier](../../tests/io.test.mjs) et [projection](../../tests/projection.test.mjs).
