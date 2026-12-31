# FormCraft

Moteur de formulaires en développement sous licence MIT. Le MVP prend en charge les champs texte, les listes de choix et la validation des champs requis.

## Plan de travail

Stack : React, TypeScript, Zod, Vite, Vitest, Playwright.
Objectif : moteur de formulaires schema-driven et visual builder : champs dynamiques/conditionnels/imbriqués, validation incl. async, custom fields, wizard, import/export de schéma, état et composants réutilisables accessibles.
MVP : schéma JSON + rendu typé et validation d'un formulaire simple, exemples et tests. Ajouter visual builder, conditions et étapes séparément. Pas de secrets dans les modèles ; valider/sanitiser les schémas importés.

Critère de validation du MVP — Rendre un champ requis et refuser une soumission vide puis accepter une valeur valide.

## Vérification

node --version && node --test setup.test.mjs

Ce contrôle vérifie uniquement les prérequis et la documentation. Lors du premier développement, verrouiller les dépendances et ajouter le test fonctionnel décrit ci-dessus.

## Démarrage du MVP

Avec Node.js 22.13 ou une version supérieure compatible avec les dépendances :

```sh
npm ci
npm run dev
```

Le composant `Form` dans `src/Form.tsx` reçoit un schéma de champs et une fonction `onSubmit`. Par défaut, un champ est sur une ligne ; `type: 'textarea'` permet une réponse sur plusieurs lignes ; `type: 'select'` affiche une liste de choix native. Les champs marqués `required` refusent les valeurs vides ou composées uniquement d'espaces. Les valeurs valides sont transmises à la fonction de soumission. L'exemple dans `src/main.tsx` montre son utilisation.

La prop facultative `initialValues` initialise les valeurs au montage, par nom de champ. Elles déclenchent les conditions et sont validées à la soumission ; les champs masqués ou absents du schéma ne sont pas soumis. Modifier la prop ensuite ne remplace pas les saisies : remonter `Form` avec une nouvelle clé pour initialiser un autre formulaire.

Pour importer un schéma JSON externe, utiliser `parseFormSchema(json)` depuis `src/schema.ts` avant de le transmettre à `Form` et gérer les exceptions pour informer l'utilisateur. L'import accepte uniquement les propriétés `name`, `label`, `description`, `group`, `type` (`text`, `textarea` ou `select`), `options`, `required`, `minLength`, `maxLength` et `showWhen`, refuse les propriétés inconnues et les noms réservés ou dupliqués, et limite la taille à 100 000 caractères et 100 champs. Les libellés sont affichés comme texte par React.

Une `description` facultative fournit une aide liée au champ ; elle reste accessible avec le message d'erreur lorsque la validation échoue.

Un champ `select` fournit `options: [{ value: 'ht', label: 'Haïti' }, { value: 'jm', label: 'Jamaica' }]` : entre 1 et 100 options aux valeurs uniques non vides, sans espaces autour, avec des libellés non vides (200 caractères maximum chacun). La valeur vide représente l'absence de choix ; une valeur initiale qui ne correspond à aucune option est refusée à la soumission. Les conditions `showWhen` comparent la valeur de l'option. Les éventuelles limites de longueur s'appliquent à la valeur sélectionnée, comme pour les autres champs.

Les bornes facultatives `minLength` et `maxLength` comptent les unités UTF-16, comme les attributs HTML correspondants. Une valeur facultative vide reste valide ; les bornes s'appliquent aux valeurs non vides. La borne minimale ne peut pas dépasser la maximale.

Un champ peut définir `showWhen: { field: 'nomDuChamp', equals: 'valeur' }` pour apparaître lorsque le champ précédent référencé est visible et contient exactement cette valeur. Les références doivent viser un champ défini plus haut. Un champ masqué n'est ni validé ni soumis et ne déclenche pas d'autres conditions. Sa valeur reste en mémoire si le champ redevient visible.

Pour exporter un schéma, appeler `exportFormSchema(schema)` depuis `src/schema.ts`. La fonction valide le schéma, puis renvoie une chaîne JSON réimportable avec `parseFormSchema` ; elle lève une exception pour les données invalides ou dépassant la limite de taille.

```sh
node --test setup.test.mjs
npm test
npm run build
```

### Formulaire par étapes

La propriété facultative `steps` du schéma, ou la prop `steps` prioritaire, regroupe les noms des champs en tableaux non vides, dans l’ordre du schéma : `steps={[["nom"], ["detail"]]}`. Chaque champ doit figurer exactement une fois. Les étapes du schéma sont validées et conservées lors de l’export et de l’import JSON. Le bouton Suivant valide les champs visibles de l’étape ; Précédent conserve les réponses. À la dernière étape, seuls les champs visibles sont soumis. Pour changer de schéma ou d’étapes, remonter le formulaire avec une nouvelle clé.

La prop facultative `validateAsync(values, signal)` retourne une promesse contenant les messages d’erreur par nom de champ (ou un objet vide). Elle reçoit uniquement les champs visibles de l’étape courante après validation locale. La navigation avant et la soumission attendent sa réponse ; modifier une valeur ou revenir invalide la réponse en cours. Une promesse rejetée affiche une erreur et permet de réessayer. Le signal `AbortSignal` est annulé lors d’une modification, d’un retour ou du démontage ; le callback peut l’utiliser pour annuler sa requête. Les callbacks existants qui acceptent uniquement `values` restent compatibles. Le callback est fourni par l’application et ne fait pas partie du JSON.

### Constructeur minimal

L’application propose un éditeur des libellés et du caractère requis des champs existants, un aperçu utilisant `Form` et un export JSON validé. Les noms, conditions et étapes du schéma sont conservés ; les brouillons invalides ne peuvent pas être exportés. Le composant `Builder` reçoit son schéma initial par `initialSchema`.

Chaque champ peut recevoir un texte d’aide facultatif de 1 000 caractères au maximum. Il apparaît dans l’aperçu et reste associé au champ pour les technologies d’assistance ; le vider ou ne saisir que des espaces supprime la description du schéma exporté.

Le constructeur ajoute également des champs texte avec un nom unique valide et un libellé. Pour un schéma à étapes, choisir l’étape : le champ est inséré à sa fin sans modifier les références existantes.

Pour chaque champ, « Type de champ » choisit un texte sur une ligne, sur plusieurs lignes ou une liste de choix. Le constructeur ajoute, modifie et supprime les options de la liste ; il refuse les valeurs vides ou dupliquées. Changer vers un autre type retire les options du schéma, et Annuler les restaure. Le choix est reflété dans l’aperçu et conservé dans le schéma exporté. Les réponses de l’aperçu sont conservées entre les types texte, mais réinitialisées lors du passage vers ou depuis une liste, ou lors de l’ajout, la suppression ou la modification d’une valeur d’option.

La suppression est refusée lorsqu’un champ est référencé par `showWhen`, ou si elle laisserait un formulaire ou une étape invalide. Une suppression valide réinitialise l’aperçu.

Les boutons Monter et Descendre sont accessibles au clavier et déplacent un champ dans son étape. Les déplacements qui traversent une étape ou invalident une condition sont refusés ; un message annonce le résultat et l’aperçu est réinitialisé après déplacement.

Chaque champ peut être affiché selon la valeur exacte d’un champ précédent via « Afficher si » et « Valeur attendue ». Choisir « Toujours afficher » retire la condition. Modifier une condition réinitialise l’aperçu.

Pour renommer un champ, saisir un nouveau nom et utiliser Renommer. Les références de conditions et d’étapes sont mises à jour ensemble après validation ; un nom invalide ou déjà utilisé est refusé sans modifier le schéma. L’aperçu est réinitialisé après renommage.

Dans le constructeur, choisir « Nouvelle étape » lors de l’ajout d’un champ crée cette étape avec son premier champ. Le schéma entier est validé avant toute modification, y compris ses conditions existantes.

### Rendu personnalisé local

La prop facultative `renderers` associe un nom de champ à une fonction React locale, par exemple `renderers={{ name: props => <input {...props} /> }}`. Le contrôle doit transmettre toutes les propriétés reçues à un élément de saisie compatible afin de conserver les valeurs, la validation, le focus et les associations accessibles. Les champs sans entrée utilisent leur rendu natif. Les fonctions restent dans le code de l’application : elles ne font pas partie du JSON importé ou exporté.

### Groupes visuels

La propriété facultative `group` contient le libellé d’un groupe visuel. Des champs contigus portant le même libellé sont affichés dans un `fieldset` avec une `legend`. Un groupe doit rester contigu et dans une seule étape ; un groupe dont tous les champs sont masqués ne produit aucun élément. Les valeurs restent plates : il ne s’agit pas de données imbriquées. Le constructeur conserve les groupes importés et refuse les opérations qui rendraient leur ordre invalide.

Dans le constructeur, « Groupes visuels » permet de choisir une légende et une plage contiguë de champs pour créer ou renommer un groupe. Une plage invalide ou répartie sur plusieurs étapes est refusée. Le bouton de suppression retire le regroupement sans supprimer les champs ; l’aperçu est réinitialisé après modification.

Le constructeur propose « Annuler » et « Rétablir » pour les modifications de schéma valides, avec un historique local limité à 50 états. Une nouvelle modification efface les états à rétablir ; annuler un brouillon invalide restaure le dernier schéma valide. Les réponses saisies dans l’aperçu ne sont pas enregistrées et l’aperçu est réinitialisé lors de la navigation dans l’historique.

Le constructeur permet de coller un schéma JSON puis de prévisualiser les champs ajoutés, supprimés et modifiés, leur ordre, les étapes et les groupes avant confirmation. L’annulation conserve le formulaire courant et ses réponses d’aperçu ; la confirmation remplace le schéma et réinitialise l’aperçu. Le remplacement peut ensuite être annulé dans l’historique, qui ne conserve pas les réponses. Le schéma actuel doit être valide pour confirmer le remplacement.

### Projection de valeurs imbriquées

`projectValues(values, mappings)` dans `src/projectValues.ts` est un adaptateur local facultatif à appeler dans `onSubmit` après validation : `projectValues(values, [{ field: 'name', path: ['person', 'name'] }])`. Chaque chemin est un tableau de clés explicites ; les champs non mappés ou absents (notamment masqués) sont omis. Les chemins vides, trop profonds, en collision ou contenant des clés réservées sont refusés, même si le champ correspondant est absent. Le formulaire continue de transmettre des valeurs plates par défaut ; cette projection ne modifie pas le schéma JSON.

Dans le constructeur, utilisez la poignée de déplacement pour réordonner les champs à la souris ou au toucher. Les boutons Monter et Descendre restent disponibles au clavier. Les déplacements respectent les étapes, les groupes et les conditions ; un déplacement invalide est annoncé et annulé.
