[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-03 · Retoucher une partie d’un trait peint

**Story à réaliser · P1 · Étape B · Web et iPad**
Prérequis fonctionnels — [QV-01](01-matiere-locale.md)

> Quand je peins une feuille ou un ruban, je veux éclaircir sa pointe et rendre uniquement cette partie brillante, sans défaire le trait ni perdre son mouvement.

## Pourquoi traiter la peinture séparément

Dans [coatStroke](../../src/editor/tools/brushDabs.ts), la couleur change déjà échantillon par échantillon. La rugosité, la lueur, la finition et le profil restent communs au trait. [writePaintSplats](../../src/splats/paintSplats.ts) lit ces valeurs avant de parcourir les échantillons. Un seul geste sur la pointe peut donc modifier toute la feuille.

La première livraison vise les traits libres et les traits du modèle ouvert dans l’atelier. Pour des ornements partagés dans une copie, passer par **Modifier** et expliciter la portée avant l’édition. La retouche directe de rubans par exemplaire peut réutiliser [QV-02](02-copies-liees.md) une fois les deux parcours réunis.

## Démonstration

1. Dans l’atelier vide, peindre un ruban vert long de 1 m dans l’air. Placer un second ruban derrière, en croisant la pointe du premier. Activer **Animer → Brise**.
2. Choisir **Teinter → Zone → Cible → Trait peint**. Les autres choix sont **Automatique** et **Sculpture**. Montrer le nom ou l’ordre du trait visé. En automatique, choisir la surface visible la plus proche. La cible explicite permet d’atteindre un trait posé sur une sculpture.
3. Stabiliser l’aperçu pendant le contact en gardant la pose visible à l’appui comme référence d’interaction. Diminuer la rugosité sur le dernier cinquième du ruban, puis ajouter une légère lueur uniquement à l’extrémité.
4. Lever la pointe. La brise reprend selon l’état antérieur. La lueur suit la feuille. Mettre en pause manuellement et retoucher encore. Cette fois, le mouvement reste en pause.
5. Effacer la lueur seulement. Transformer le trait en modèle personnel, placer deux exemplaires et inspecter les deux extrémités.

## Décisions de geste

- Verrouiller le fragment touché. `strokeId` peut désigner plusieurs fragments d’un même geste. Une retouche ne saute ni une rupture dans l’air ni une autre portion du ruban qui repasse à proximité.
- Pour la sélection, tenir compte de la largeur visible du trait et de sa profondeur. Si les échantillons sont très espacés, rattacher la touche au segment le plus proche puis pondérer ses extrémités. Ne pas atteindre le trait derrière un solide opaque. En cas d’égalité, garder une priorité stable et indiquer la cible.
- En mode **Trait peint**, un appui dans le vide ne modifie pas le sol. Sur une forme sans peinture, afficher « Aucun trait ici ». La désactivation de **Suivre la surface** dans Peindre ne transforme pas la retouche en dépôt dans l’air.
- Une gomme réglée sur la matière révèle le fini initial. L’artiste peut encore utiliser **Objet entier** pour harmoniser le trait de base sans effacer ses différences locales.

## Intégration à prévoir

1. Renvoyer un identifiant de trait et une position sur le segment dans [EditorCursor](../../src/editor/viewport/editorCursor.ts). Réutiliser [paintBounds](../../src/splats/paintBounds.ts) pour exclure les traits éloignés. Couvrir les pointes animées ou fournir une pose d’édition explicite avant contact si l’effet ne peut pas être inversé.
2. Conserver un masque clairsemé par trait, indexé par ses échantillons stables ou une abscisse locale. Préserver les données brutes et l’ordre des échantillons. Les marques restent dans le même repère que le ruban en cas de regroupement.
3. Résoudre les valeurs locales lors de la préparation des points. Garder les tangentes, la graine d’animation et l’opacité lorsque seul le fini change. Remplacer les tableaux touchés sans modifier les instantanés précédents. Invalider uniquement les plages nécessaires.
4. Valider les identifiants et intervalles à la lecture. Rejeter une référence hors limites avant l’ouverture. Les anciens traits sans masque gardent le chemin actuel et leur coût.

## Critères d’acceptation

- [ ] **03-A · Portion.** Sur un trait de 101 points espacés de 1 cm, viser le point 90 avec un rayon de 5 cm. Les points 0 à 84 et 96 à 100 gardent exactement leurs propriétés. Le cœur prend le nouveau fini.
- [ ] **03-B · Croisement.** Le ruban arrière et l’autre branche d’un trait en U restent intacts. Le survol identifie la portion réellement éditée.
- [ ] **03-C · Canaux.** Modifier la lueur puis l’effacer conserve la rugosité locale, la couleur de chaque échantillon et la brise.
- [ ] **03-D · Interruption.** Une prise à deux doigts pendant le geste restaure la pose, le choix de pause et l’historique. Une pointe tenue immobile ne cumule pas de marques.
- [ ] **03-E · Réemploi.** Regrouper, dupliquer, enregistrer puis rouvrir. Le trait conserve sa longueur, ses tangentes et ses propriétés. Aucune collision nouvelle sur un objet fait exclusivement de peinture.
- [ ] **03-F · Rendu.** Le nombre de points et la plage GPU des traits étrangers sont inchangés. Vérifier aussi le rendu en jeu.

**Tests à étendre** — [éditeur](../../tests/editor.test.mjs), [rendu](../../tests/rendering.test.mjs), [atelier d’objets](../../tests/browser/objects.spec.mjs) et [petits pinceaux](../../tests/browser/fineBrush.spec.mjs).
