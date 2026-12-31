[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-16 · Éclairer les surfaces par un premier rebond coloré

**Story à réaliser · P2 · Étape E · Web et iPad**
Prérequis fonctionnels — [QV-05](05-occlusion-contacts.md)

> Quand je place une pierre blanche sous un auvent, je veux qu’elle prenne un peu de la chaleur du sable éclairé. Si je remplace le sable par un tapis bleu, je veux voir cette nuance changer sur le dessous de l’auvent.

## Éprouvette et limite de la première livraison

Sous un auvent blanc mat, placer une paroi verticale blanche partiellement à l’ombre. Au soleil, devant elle, installer un panneau ocre mat de 2 × 2 m. Garder une seconde paroi derrière une cloison opaque et une plage de gris exposée. Remplacer l’ocre par un bleu de même luminance. La première paroi reçoit une nuance locale, la paroi masquée reste neutre et le ciel conserve sa couleur.

[Le matériau actuel](../../src/splats/shaders/finish.ts) emploie déjà les couleurs analytiques du ciel et du sol, la normale, le soleil, les lampes et des reflets. Le nouvel apport dépend du pigment et de l’éclairement des surfaces voisines. La première tranche simule **un rebond diffus du soleil sur les surfaces statiques**. Les caustiques, les miroirs, la propagation récursive, les lampes mobiles et les particules émissives restent hors périmètre.

## Expérience d’édition

1. Dans **Ciel et lumière → Rebond de couleur**, activer la fonction, initialement coupée. Proposer **Force** de 0 à 100 %, départ 25 %, et **Portée** de 0,5 à 6 m, départ 2 m.
2. Indiquer « Calcul de la lumière » pendant la préparation. L’atelier continue de répondre. Afficher l’éclairage direct dès la première image. Un support périmé ne doit laisser aucune ancienne tache sur un objet déplacé.
3. Afficher **Rebond seul** pour isoler la contribution sur fond noir, puis **Comparer** pour l’éteindre temporairement dans l’image complète. Fermer la fiche avant d’enregistrer. Les deux modes de vérification restent hors du fichier et des vignettes.
4. Changer la couleur du panneau. Déplacer un écran entre lui et le récepteur. Tourner le soleil pour le mettre à l’ombre. Vérifier chaque changement après stabilisation. Tester ensuite le parvis et l’intérieur de la galerie depuis deux vues opposées.
5. À zéro, retirer complètement l’apport. Une modification de force seule réutilise le résultat valide. L’éclairage de travail neutralise le rebond jusqu’au retour dans la scène.

## Prototype technique à valider par la mire

| Élément | Choix initial et protection |
| --- | --- |
| Donneurs | Échantillons espacés du sol, des sculptures et des exemplaires statiques suffisamment couverts. Pondérer par aire représentée pour que doubler la densité de points ne double pas l’énergie. |
| Énergie reçue | Pigment diffus en linéaire, orientation, visibilité du soleil et intensité. Écarter spéculaire, émission et lumière déjà réfléchie. Un objet dans l’ombre ne renvoie aucune composante de soleil direct. |
| Transport | Grille clairsemée en coordonnées monde, pas initial à tester de 0,25 ou 0,50 m. Conserver couleur, direction dominante et confiance. Rejeter les couples de faces incompatibles et les trajets bloqués. |
| Récepteurs | Interpoler localement selon position et normale. Réduire sur un métal, conserver une réponse diffuse sur le mat. Les acteurs mobiles peuvent lire le champ sans y déposer de trace. |
| Coût | Allouer par régions occupées et fixer une enveloppe mémoire. Un exemple dense de 64³ cellules à 8 octets vaut 2 Mio par champ avant index et copies. Comparer à l’option clairsemée. |

- Construire une représentation des obstacles indépendante de la caméra. Distinguer les deux faces d’une cloison fine. Valider la visibilité entre donneur et récepteur. L’[occlusion de contact](05-occlusion-contacts.md) peut réduire une partie de l’indirect au contact, mais sa profondeur écran ne suffit pas à bloquer un trajet hors champ.
- Préférer une baisse de contribution sur les trajets ambigus à un passage à travers un mur. Un panneau éclairé hors du cadre peut continuer d’éclairer la scène. Exclure le résultat de l’image précédente du calcul de la lumière incidente.
- Recalculer les régions affectées par une sculpture, un déplacement, une teinte, une modification des ombres ou du soleil. Étendre l’invalidation de la portée et inclure l’ancien emplacement. Une rotation de caméra, le halo et l’étalonnage ne déplacent pas le champ.
- Préparer hors de la boucle interactive ou en tranches bornées. Publier uniquement une révision cohérente avec [le projet](../../src/editor/sceneProject.ts) et [les lumières](../../src/splats/sceneLighting.ts). Pendant une animation rapide du soleil, suspendre l’apport périmé jusqu’à une pose exploitable. Le signaler en aperçu.
- Conserver dans le fichier les commandes de l’auteur. Reconstruire le champ pour la vignette ou signaler un rendu réduit. Sur appareil contraint, essayer une grille moins fine puis suspendre l’effet si les cloisons fuient ou si le coût dépasse le budget retenu.

## Critères d’acceptation

- [ ] **16-A · Teinte.** À 50 % de force, le passage ocre puis bleu change le signe de l’écart rouge moins bleu ajouté sur la plage blanche à l’ombre. La différence dépasse le bruit du témoin d’au moins trois fois.
- [ ] **16-B · Fuite.** Derrière la cloison, viser une contribution inférieure à 10 % de celle de la zone ouverte, y compris avec une paroi de 10 cm. Un récepteur au-delà de la portée ne reçoit rien du panneau.
- [ ] **16-C · Énergie.** Doubler la densité du donneur conserve sa contribution moyenne à 10 % près. Éteindre le soleil supprime cette contribution. Aucun emballement pendant 48 prises fixes.
- [ ] **16-D · Hors champ.** Cadrer le récepteur en excluant le donneur. À normale et pose fixes, la teinte se maintient. Une orbite ne reconstruit aucune cellule.
- [ ] **16-E · Édition.** Déplacer, repeindre, annuler avant la fin du calcul puis ouvrir une autre scène. Aucun résultat tardif, aucune tache à l’ancien emplacement, aucun cache dans le JSON.
- [ ] **16-F · Décision de livraison.** Relever mémoire maximale, temps jusqu’à stabilisation, coût au repos et en déplacement sur la pyramide et sur iPad. Si la fuite ou le coût reste excessif, garder l’effet expérimental désactivé et joindre le résultat des mires.

**Tests à étendre** — [rendu](../../tests/rendering.test.mjs), [sol](../../tests/floor.test.mjs), [lumières](../../tests/lights.test.mjs), [projection](../../tests/projection.test.mjs) et [scène animée](../../tests/performance/animated.spec.mjs).
