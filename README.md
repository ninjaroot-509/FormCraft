# FormCraft

Projet en préparation sous licence MIT. Le MVP reste à implémenter.

## Plan de travail

Stack : React, TypeScript, Zod, Vite, Vitest, Playwright.
Objectif : moteur de formulaires schema-driven et visual builder : champs dynamiques/conditionnels/imbriqués, validation incl. async, custom fields, wizard, import/export de schéma, état et composants réutilisables accessibles.
MVP : schéma JSON + rendu typé et validation d'un formulaire simple, exemples et tests. Ajouter visual builder, conditions et étapes séparément. Pas de secrets dans les modèles ; valider/sanitiser les schémas importés.

Critère de validation du MVP — Rendre un champ requis et refuser une soumission vide puis accepter une valeur valide.

## Vérification

node --version && node --test setup.test.mjs

Ce contrôle vérifie uniquement les prérequis et la documentation. Lors du premier développement, verrouiller les dépendances et ajouter le test fonctionnel décrit ci-dessus.
