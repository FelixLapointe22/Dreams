# Éclairer une scène

Pour voir un exemple animé, ouvrez **Galerie → L’Horloge des marées · 1 M**, puis **Jouer**. Deux projecteurs alternent au rythme de l’horloge. Les trois orbes allument la source centrale. Touchez **Éditer** pour retrouver les positions de départ et inspecter les branchements.

## Éclairer une sculpture

1. Dans **Atelier vide**, posez une forme sur le disque. Dans **Réglages → Ciel et lumière**, réglez la lumière ambiante à 15 % et l’intensité du soleil à zéro. Le disque permettra de lire le contour du faisceau et l’ombre.
2. Ouvrez **Lumières → ＋ Spot**. Touchez le sol à côté de la forme. La source se place 2,2 m au-dessus du point touché.
3. Touchez **Viser dans la scène** et désignez la sculpture. Essayez une intensité de 4 et une ouverture de 76°. Augmentez la **Portée** si le faisceau ne l’atteint pas. La **Douceur du bord** adoucit le contour du faisceau.
4. Choisissez une couleur et le motif **Fenêtre**. Essayez aussi **Stores** et **Feuillage**, ou revenez à **Aucun**. Ces motifs découpent la lumière et suivent le spot.
5. Ajoutez une **Lampe** de couleur froide de l’autre côté. Réduisez son intensité pour garder du relief. Une lampe éclaire dans toutes les directions, sans réglage d’angle ni de motif.

La liste **Lumières de la scène** permet de retrouver une source hors champ. **Position et orientation** donne accès à X, Y et Z, à la direction et à l’inclinaison du spot. Les réglages sont annulables. La scène conserve jusqu’à six sources locales en plus du soleil.

## Ombres et performances

- Pour le soleil, activez **Ciel et lumière → Ombres du soleil**. Pour un spot ou une lampe, utilisez **Ombres** dans sa fiche.
- Dans **Objets**, sélectionnez un exemplaire puis ouvrez **Ajuster → Projeter une ombre**. Désactiver ce bouton empêche cette copie de masquer la lumière. Sa surface continue de recevoir les ombres des autres objets.
- Les ombres se posent sur les surfaces présentes, y compris le disque de départ. Si vous retirez le disque, son ombre et sa surface de réception disparaissent. La sculpture et les traits de peinture participent aussi à la projection.
- Pendant un trait, le moteur réutilise la dernière carte disponible. Le recalcul reprend après 200 ms de repos et la fin du calcul de la surface. Une seule source est actualisée par image. Pour une scène lourde, gardez les ombres sur la source principale et coupez-les sur les lumières de remplissage. Une lampe demande deux vues de profondeur, un spot une seule.
- **Éclairage de travail** aide à modeler dans une scène sombre. Il reste propre à l’éditeur. Le jeu et les vignettes utilisent l’éclairage de la scène.

## Faire varier une source

Dans la fiche d’une lumière, choisissez **Branchements dans Logique**. On peut aussi partir de **Logique → Gadgets → Lumière**. Une source allumée sans fil garde l’intensité de sa fiche. Quand elle reçoit un signal, celui-ci module son intensité. Une source éteinte reste éteinte.

- **Alternance**. Ajoutez une horloge en ping-pong, reliez sa sortie aux deux sources puis choisissez **Inverser le signal** sur la seconde. Lancez **Tester** ou **Jouer**.
- **Déclenchement au passage**. Reliez une zone de détection à l’entrée de la lumière et traversez-la avec le pantin. Inversez le signal pour éteindre la lumière à l’entrée.

Enregistrez une création ou exportez un **Projet JSON** pour conserver ces réglages et les fils. Les formats PLY et SPLAT contiennent un instantané de la géométrie. L’option d’éclairage de l’export prend en compte le ciel et le soleil. Elle ne transporte ni les sources locales ni les cartes d’ombres.

## Repères vidéo et techniques

Le [tutoriel de YoungText](https://www.youtube.com/watch?v=yld7DgkTFvA&t=41s) a inspiré le travail en ambiance sombre, les [motifs du spot](https://www.youtube.com/watch?v=yld7DgkTFvA&t=200s), la [lampe omnidirectionnelle](https://www.youtube.com/watch?v=yld7DgkTFvA&t=262s), les [lumières alternées](https://www.youtube.com/watch?v=yld7DgkTFvA&t=411s) et le [déclenchement par zone](https://www.youtube.com/watch?v=yld7DgkTFvA&t=461s).

Le moteur [planifie les mises à jour](../src/splats/sceneLighting.ts) et [partage les cartes de profondeur](../src/splats/shadowAtlas.ts). Chaque vue occupe une tuile de 512 × 512 dans une texture allouée à la demande, jusqu’à 2 048 × 2 048. Le [shader](../src/splats/shaders/lights.ts) compare la profondeur au point éclairé avec un filtrage matériel, sans lancer de rayons. Les détails plus fins qu’un texel de la carte peuvent donner des ombres imprécises.
