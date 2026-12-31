[Dossier](README.md) · [Contrats communs](contrats.md) · [Recette](recette.md) · [Références](references.md)

# QV-14 · Faire le point sur un sujet

**Story à réaliser · P2 · Étape E · Web et iPad**
Prérequis fonctionnels — [QV-05](05-occlusion-contacts.md) et [QV-11](11-etalonnage.md) et [QV-13](13-camera.md)

> Quand je montre un gardien devant la pyramide, je veux faire le point sur ses yeux puis sur la porte, depuis le même endroit. Je veux enregistrer ces deux intentions sans toucher à la lumière.

## Image de référence

Placer trois panneaux portant des rayures verticales à 2, 5 et 12 m de profondeur devant une caméra fixe, légèrement décalés pour les voir simultanément. Intercaler des brins de végétation et un trou dans le premier plan. Au point à 5 m, les rayures du milieu restent lisibles. Celles des deux autres plans perdent du contraste. Le fond visible dans le trou doit garder sa propre profondeur.

La première livraison couvre les [plans enregistrés](13-camera.md), leur aperçu, leur rappel et la carte de Galerie. La caméra du pantin continue de privilégier la lecture des obstacles. L’animation de focale, le suivi automatique d’un personnage et les transitions entre plans sont hors de cette tranche.

## Parcours

1. Depuis **Réglages → Caméra et gestes → Plans**, ouvrir la fiche d’un plan puis **Mise au point**. L’effet est désactivé au départ. L’activer initialise la distance sur la profondeur de la cible orbitale et le flou à 25 %.
2. Choisir **Toucher le sujet**. Afficher une mire et consommer le prochain appui valide. Sur le visage du gardien, montrer la distance mesurée, puis rendre la navigation. Une pression sur le ciel conserve la valeur et affiche « Touchez une surface visible ».
3. Régler **Distance nette** en mètres de 0,10 m au plan lointain moins une marge de 0,01 m, avec saisie fine. Régler **Flou** de 0 à 100 %. Un aperçu **Zone nette** identifie le plan par des contours et une légende. Garder les repères nets.
4. Dupliquer le plan, toucher la porte, puis basculer entre les deux cartes. La caméra et la lumière restent fixes. Une orbite manuelle conserve la distance numérique, sans suivre l’ancien sujet. Proposer un nouveau point par toucher.
5. **Appliquer** modifie le plan en une action. **Annuler** restaure sa version antérieure. **Désactiver** conserve la dernière distance dans ce plan. Quitter le plan via **Retour** restaure aussi les paramètres optiques précédents.

## Définition de la profondeur et du flou

- Utiliser la profondeur positive le long de l’axe de la caméra, en mètres. Pour un point monde `p`, prendre le produit scalaire de `p − positionCaméra` avec la direction de visée normalisée. Deux points sur le même panneau frontal, même en bord de champ, ont la même distance de netteté.
- Reprendre [la première surface fiable](05-occlusion-contacts.md) même si les ombres de contact sont coupées. Distinguer le ciel connu d’un trou de mesure. Pour une mesure tactile, vérifier la correspondance entre coordonnées CSS, résolution réelle et vue affichée. Accepter une seule lecture ponctuelle si nécessaire, sans lecture continue pendant l’orbite.
- Modèle de départ à évaluer pour une profondeur `z` et une mise au point `f` exprimées en mètres. Utiliser un rayon signé proportionnel à `(z − f) / max(z, 0.10)`. Borner sa valeur absolue à 1,5 % du petit côté à pleine force. Il s’agit d’un réglage artistique. Documenter le rayon réel après réduction de résolution.
- Séparer premier plan et arrière-plan au filtrage. Dilater prudemment la couverture des objets proches avant recomposition. Refuser le mélange d’un arrière-plan brillant par-dessus une silhouette nette. Réduire l’effet sur les zones ambiguës, garder le ciel à grande distance et préserver les trous.
- Filtrer les couleurs linéaires prémultipliées après la brume et avant le halo de [la chaîne d’image](11-etalonnage.md). Partir d’un filtrage à demi-résolution et d’un noyau fixe. Comparer avec une référence de meilleure qualité sur une image immobile.

## Intégration et échecs

Relier la mire à [EditorCursor](../../src/editor/viewport/editorCursor.ts) sans déposer de matière ni déplacer la sélection. Lors d’un changement de plan, de résolution ou d’orientation de l’écran, recalculer les tampons avant la première image présentée. En cas d’indisponibilité, maintenir la vue nette avec « Flou suspendu sur cet appareil » et conserver les données du plan. La désactivation du dernier consommateur rend les ressources de profondeur.

## Critères d’acceptation

- [ ] **14-A · Distance.** Toucher le centre puis un bord du même panneau à 5 m, hors discontinuité. Viser un écart inférieur à 5 cm. Le ciel ou une touche sans profondeur fiable ne change aucune valeur.
- [ ] **14-B · Netteté.** Sur la mire à 5 m et à 75 % de flou, conserver au moins 90 % du contraste des rayures centrales et diminuer d’au moins 20 % celui des deux autres panneaux par rapport au témoin. Mesurer selon la [recette](recette.md).
- [ ] **14-C · Masquage.** Sur le gardien net devant le ciel clair, aucun liseré clair continu dans sa silhouette. Les brins et le trou du panneau laissent voir le bon plan. Vérifier aussi le cas inverse.
- [ ] **14-D · Indépendance.** Désactiver les contacts sans perdre la profondeur de champ. À flou nul, aucune passe de flou. Les sources de lumière, masques et données physiques restent inchangés.
- [ ] **14-E · Plans.** Rappeler les deux cartes après réouverture. La Galerie suit le choix d’ouverture. Le jeu reste net. Au retour, la mise au point et la distance précédentes sont restaurées.
- [ ] **14-F · Robustesse.** Interrompre le pointage avec un second doigt, tourner l’iPad et simuler une perte de contexte. Aucun geste de création parasite, aucune image restée floue après désactivation.

**Tests à étendre** — [navigation en atelier](../../tests/browser/navigation.spec.mjs), [rendu](../../tests/rendering.test.mjs), [Galerie](../../tests/browser/gallery.spec.mjs) et [mesure de charge](../../tests/performance/studio.spec.mjs).
