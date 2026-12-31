[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-15 · Sculpter une nappe de brume et révéler les faisceaux

**Story à réaliser · P2 · Étape E · Web et iPad**
Prérequis fonctionnels — [QV-05](05-occlusion-contacts.md) et [QV-11](11-etalonnage.md)

> Quand j’abaisse une brume au ras du bassin, je veux garder le sommet des palmes clair. Dans la galerie, je veux voir la lumière qui traverse une ouverture et s’arrête sur le mur.

## Deux démonstrations complémentaires

**Bassin.** Depuis une vue à hauteur du pantin, regarder une pierre à travers la brume puis la même pierre depuis le dessus. La partie basse se fond dans la couleur de l’eau. En sortant de la nappe, le reste du jardin demeure lisible.

**Galerie.** Faire entrer un spot à travers une ouverture dans un mur, avec un second mur au fond. Déplacer un volet opaque. La portion lumineuse se rétrécit à mesure que le volet passe devant la source. Fermer le volet coupe le faisceau et conserve la brume de base.

La [brume de distance actuelle](../../src/splats/shaders/splat.ts) dépend de l’éloignement et de la direction du soleil. On la garde pour la perspective générale. Cette story ajoute des volumes indépendants, manipulables et traversables.

## Parcours et bornes proposées

1. **Ciel et lumière → Brumes locales → Ajouter**. Choisir une boîte orientable ou une ellipsoïde. Placer le centre par toucher sur la surface avec un décalage vertical d’une demi-hauteur. Le volume initial de 4 × 0,6 × 4 m repose sur le support.
2. Montrer une cage légère en édition avec poignées de déplacement, rotation et dimensions complètes en mètres. Accepter de 0,1 à 50 m par axe. Sélectionner par la liste quand la caméra est à l’intérieur. Une cage fermée rend les gestes aux outils courants.
3. Régler la **Couleur** initiale gris bleuté `#b9cad0`, la **Densité** de 0 à 100 % avec 20 % proposés et le **Fondu des bords** de 0 à 100 % avec 30 % proposés. Expliquer la densité comme la fraction de fond masquée après un mètre en plein cœur.
4. **Rayons** initialement coupés. Choisir le soleil ou un spot de la scène avec ombres actives. Régler l’intensité de diffusion de 0 à 100 %, proposée à 35 %. Quand les ombres manquent, expliquer la dépendance et conserver la brume simple.
5. Nommer, masquer, dupliquer ou supprimer un volume. Proposer quatre volumes par création, chacun avec une source au plus. Une cinquième tentative mène à la liste des volumes existants. Aucun volume ne consomme une place de lampe.
6. Passer en jeu, traverser la zone, monter au-dessus et revenir dans l’atelier. Les volumes restent hors des calculs de collision, des exports de géométrie et des gestes de sélection courants.

## Rendu et cas limites

- Calculer en espace local l’intervalle où le rayon de vue traverse chaque volume. Garder sa longueur en mètres monde. Borner par le plan proche et la [première surface fiable](05-occlusion-contacts.md). Pour le ciel, limiter à la sortie du volume ou au plan lointain. À l’intérieur, commencer à la caméra dans la limite du plan proche.
- Pour une densité `d` en fraction, une longueur uniforme `L` laisse passer `(1 − d)^L` du fond. Prévoir les valeurs limites, notamment un segment vide à 100 %. Le fondu diminue la densité vers la frontière sur une fraction de la demi-dimension locale.
- Découper le trajet aux entrées et sorties. Additionner les coefficients d’extinction des volumes actifs sur chaque intervalle et pondérer les couleurs par leur contribution. Composer de l’avant vers l’arrière. Une permutation des identifiants ne doit modifier ni la teinte ni l’opacité.
- Commencer par une intégration analytique des segments uniformes sans rayons. Pour la variante éclairée, tester 4 et 8 pas à demi-résolution. À chaque pas, réutiliser la projection, le motif, la puissance instantanée et la carte d’ombre valide de [la source](../../src/splats/sceneLighting.ts). Respecter ses limites d’atlas.
- Si la source est éteinte ou déplacée avec une ombre périmée, suspendre les rayons concernés. Sa suppression retire la référence et laisse le volume. Annuler la suppression rétablit le lien. Pas de faisceau par défaut traversant un mur.
- Réconcilier la brume de distance avec [la composition linéaire](11-etalonnage.md). Tester des couches translucides devant, dans et derrière le volume. Atténuer les cas de profondeur incertaine. Documenter tout écart résiduel sur les peintures très transparentes.
- En repli, réduire les pas et la résolution puis retirer les rayons avant de suspendre un volume. Zéro densité, volume masqué ou hors champ ne déclenche aucun travail d’intégration. Les poignées et repères restent nets.

## Critères d’acceptation

- [ ] **15-A · Épaisseur.** Sans fondu, rayons ni brume globale, sur fond blanc et brume noire à 20 %, mesurer une transmission linéaire de 80 % à 1 m et 64 % à 2 m, à deux points de pourcentage près.
- [ ] **15-B · Occlusion.** Un panneau opaque devant la nappe reste intact. Placé à mi-distance, il reçoit seulement la fraction avant lui. Aucun rectangle visible hors de la cage.
- [ ] **15-C · Traversée.** Entrer dans une boîte tournée puis dans une ellipsoïde étirée. Aucun écran plein soudain ou valeur non finie à la frontière. Échanger les deux volumes dans la liste laisse la capture stable.
- [ ] **15-D · Volet.** Un spot avec ombres donne un faisceau partiel puis nul sous fermeture. Le mur arrière cache la suite du faisceau. Effacer puis restaurer le spot rétablit l’association.
- [ ] **15-E · Projet.** Après réouverture, retrouver les volumes, leurs noms, états et références. Les collisions, le nombre de points et la brume globale sont inchangés.
- [ ] **15-F · Coût.** Mesurer zéro, un puis quatre volumes superposés. Vérifier les paliers de repli, les données conservées et l’absence de travail pour quatre volumes entièrement hors champ.

**Tests à étendre** — [ombres](../../tests/lights.test.mjs), [rendu](../../tests/rendering.test.mjs), [éclairage en atelier](../../tests/browser/lights.spec.mjs), [navigation](../../tests/browser/navigation.spec.mjs) et [charge](../../tests/performance/studio.spec.mjs).
