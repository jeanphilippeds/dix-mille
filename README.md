# Dix Mille

[Ouvrir le compteur](https://jeanphilippeds.github.io/dix-mille/)

Un compteur de points pour 1 à 6 joueurs. Tout fonctionne dans le navigateur.
La partie reste sur l’appareil, dans le stockage local du navigateur.

## Jouer

- Ouvrez **Nouvelle partie**, choisissez 5 000 ou 10 000 points et renseignez les prénoms.
- Les trois options sont activées par défaut. Décochez **Multiples de 100 uniquement** pour afficher le bouton **+50** et autoriser les corrections qui ne sont pas des multiples de 100.
- Pour marquer 1 700 points, appuyez sur **+1 000**, **+500**, **+100**, **+100**, puis **Valider**.
- Le tour passe au joueur suivant. Touchez un joueur pour changer la cible de la saisie ou **Passer** pour jouer un tour à zéro.
- Touchez le crayon à côté du joueur pour modifier son nom ou son **Score total**. La correction conserve le tour, les points en attente et les séries de zéros. Elle ne modifie aucun autre score.
- Avec le même crayon, choisissez **Supprimer le joueur** et confirmez. Ses tours restent dans l’historique. Si c’était à lui de jouer, ses points en attente sont annulés et le tour passe au suivant. Il faut garder au moins un joueur.
- **Annuler**, **Ctrl+Z** ou **⌘Z** annule la dernière action (incrément, validation, correction de score, ajout ou suppression d’un joueur). Annuler une validation rouvre le tour et rétablit les scores.
- Par défaut, une égalité exacte fait redescendre les joueurs rattrapés au palier strictement inférieur (0, 2 500, 5 000 ou 7 500). Par exemple, à 5 000 on revient à 2 500. Décochez **Pénalité en cas d’égalité** pour autoriser les ex æquo.
- Si un joueur passe trois de ses tours de suite, il redescend au palier précédent. Sa série repart à zéro après la pénalité ou dès qu’il marque des points. Les tours des autres joueurs ne changent pas sa série. Pour jouer sans cette règle, décochez **Pénalité après trois zéros consécutifs** dans **Nouvelle partie**. La case est cochée par défaut à chaque nouvelle partie.
- Le premier joueur qui atteint ou dépasse l’objectif gagne.

## Développement

Servez le dossier `site` avec un serveur HTTP statique, par exemple
`python3 -m http.server 8000 --directory site --bind 127.0.0.1`, puis ouvrez
<http://127.0.0.1:8000/>. Aucune compilation ni dépendance à installer.

Lancez les tests avec `node --test` (Node.js 24).
GitHub Actions les exécute sur les pull requests et publie le contenu de
`site` sur GitHub Pages après chaque mise à jour de `main`.

Les polices Outfit et Fugaz One sont servies localement sous licence SIL OFL.
Les licences figurent dans `site/fonts`.
