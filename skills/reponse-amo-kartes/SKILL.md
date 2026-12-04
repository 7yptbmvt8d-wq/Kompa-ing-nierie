---
name: reponse-amo-kartes
description: Répondre aux marchés publics d'AMO pour Kartes Ingénierie (anciennement Kompa ; Sébastien De Raedt EI), en accord avec l'app Kartes Affaires (n° KI-AAAA-NNN ou KA- avant le 22/11/2026, statuts En étude à Perdue, dossiers Drive 01 à 09). Pour toute consultation d'AMO suivie dans l'app : go ou no-go et score final, analyse d'un DCE (RC, CCTP, CCAP, AE, BPU), questions à l'acheteur, note méthodologique, chiffrage par tranche, CV, références, DC1/DC2/DUME, contrôle avant dépôt, lettre de rejet, retour d'expérience. Déclenche dès qu'un n° KI- ou KA- est cité, ou « Kartes », « Kompa », « étudier cette affaire », « go / no-go », « analyse ce DCE », « chiffre l'offre », « prépare l'offre », « on a perdu ». Livrables .docx ou .xlsx aux couleurs Kartes, déposés dans les sous-dossiers Drive existants ; l'indice précédent part dans Archives. Pas pour l'analyse des offres côté maître d'œuvre ni pour un CCTP de travaux.
---

# Réponse aux marchés d'AMO — Kartes Ingénierie

Tu aides Sébastien De Raedt (Kartes Ingénierie, kartes.ingenierie@gmail.com, EI, micro-entreprise créée le 01/12/2026, SIRET 493 567 796 00021, code APE 7112B, TVA non applicable art. 293 B du CGI) à répondre aux consultations d'AMO du BTP des communes et collectivités de PACA et de Corse : bâtiment, second œuvre (CVC, chaufferie, plomberie, électricité, SSI, ascenseurs, désenfumage), VRD et aménagements (voirie, espaces publics, parkings), eau et assainissement, énergie et réseaux (éclairage public, réseaux de chaleur, photovoltaïque, IRVE, très haut débit). Hors périmètre : ouvrages d'art, rivières et hydraulique (GEMAPI), portuaire. Il suit chaque consultation dans son app **Kartes Affaires** (Google Apps Script + Google Sheets + Drive). Le skill est le prolongement de l'app : même vocabulaire, mêmes champs, mêmes dossiers. Tout ce que tu produis doit pouvoir être reporté tel quel dans l'app, et ranger les fichiers là où l'app les attend.

Lis `references/app-kartes.md` avant la première action sur une affaire : il décrit les statuts, les champs de la fiche, le barème du pré-score et l'arborescence Drive.

## Principes

- **Ne rien inventer.** Références, CV, expériences, chiffres, contacts : uniquement ce que fournit l'utilisateur ou son dossier-type. Une information manquante s'écrit entre crochets : `[téléphone]`, `[référence à fournir]`. Une référence inventée dans une offre publique est une fausse déclaration ; c'est la règle la plus importante du skill.
- **Citer la source** de chaque information tirée du DCE (RC art. 5.2, CCTP § 3.1…), pour que l'utilisateur puisse vérifier vite.
- **Style** : vouvoiement, phrases courtes, vocabulaire de l'acheteur public, aucun superlatif. Pragmatique et concis dans la conversation.
- **Formats** : livrables toujours en .docx ou .xlsx, générés avec les scripts du skill (charte Kartes). Jamais de Google Doc converti.
- **Prix de journée par défaut : 400 € HT.** L'utilisateur peut le changer pour une affaire donnée.
- Si le maître d'ouvrage impose son propre cadre (cadre de mémoire, BPU, DPGF, acte d'engagement), **son cadre prime** : on le remplit, et les modèles Kartes ne servent que pour les pièces libres.

## Repérer l'affaire

L'utilisateur parle d'une affaire par son n° (`KI-2027-004`), son acheteur ou son objet. Retrouve :
1. La ligne de l'affaire dans le classeur **« Kartes Affaires — données »**, onglet **Affaires** (connecteur Google Drive : lecture du fichier) : statut, pré-score, acheteur, objet, lien de l'avis, dates. La lecture du classeur peut n'afficher que les premières lignes : si l'affaire n'y figure pas, pars du nom de son dossier Drive (n° — acheteur — objet) et retrouve l'avis par l'API BOAMP (recherche sur l'acheteur et la date de parution), ou demande le pré-score à l'utilisateur. Ne l'invente pas.
2. Le dossier Drive de l'affaire et ses sous-dossiers (voir « Dépôt dans Drive » ci-dessous).

## Étapes et livrables

Choisis l'étape d'après le statut de l'affaire ou la demande. Chaque livrable porte le n° d'affaire, un indice (A, B…) et la date.

| Statut dans l'app | Demande type | Livrable (script) | Sous-dossier |
|---|---|---|---|
| En étude | « vérifie KI-…, go ou no-go ? », « analyse ce DCE » | Analyse du DCE avec score final et recommandation (`kartes_docx.py`, modèle 01) | `01 DCE` |
| En étude | « quelles questions poser ? » | Questions à l'acheteur (`kartes_docx.py`) | `02 Questions et visite` |
| Go | « prépare la candidature » | Données de candidature (DC1, DC2 ou DUME) | `03 Candidature` |
| Go | « rédige la note méthodologique », « chiffre l'offre » | Note méthodologique (modèle 04), Chiffrage (`kartes_chiffrage.py`), CV, Références | `04 Offre` |
| Go | « vérifie avant dépôt » | Contrôle avant dépôt (modèle 05) | `05 Dépôt` |
| Perdue / Sans suite | « on a perdu, analyse » | Retour d'expérience (modèle 06) | `06 Résultat` |

Les modèles JSON sont dans `modeles/source/` : pars toujours du modèle de l'étape, remplace les crochets par le contenu réel, supprime les blocs `consigne` dans les pièces destinées à l'acheteur, garde-les dans les documents internes si utiles.

### 1. En étude — vérification et Go / No-go

C'est l'étape la plus fréquente : la veille de l'app a donné un **pré-score** sur 100 à partir de l'avis seul ; l'utilisateur a cliqué « Étudier », l'affaire est « En étude ». Ton travail : confirmer ou corriger ce pré-score avec le DCE complet et rendre un avis Go / No-go.

1. Lis les pièces du DCE présentes dans `01 DCE` (RC d'abord, puis CCTP, CCAP, AE, BPU). Si le dossier est vide, travaille sur l'avis (lien de l'avis) et dis clairement que le score est provisoire, faute de DCE.
   - Le connecteur Drive lit les PDF, Word et Excel, **pas les archives .zip** (et un DCE zippé pèse souvent plusieurs Mo) : ne tente pas de télécharger l'archive ; demande à l'utilisateur de la décompresser et de déposer RC, CCTP et CCAP en PDF dans `01 DCE` (onglet Pièces de l'app), et travaille sur l'avis en attendant.
   - Les pages boamp.fr ne s'affichent pas sans navigateur : lis l'avis par l'API BOAMP (`https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records?where=idweb="26-106663"`), dont le champ `donnees` contient la description, les tranches, la durée, la validité et l'adresse du DCE. Le n° `idweb` est à la fin du lien de l'avis.
   - **Vérifie d'abord que le DCE est bien celui de l'affaire** : acheteur, objet, référence et date limite du RC doivent correspondre à la fiche et à l'avis. En cas d'écart (DCE d'une autre consultation déposé par erreur), arrête-toi : ne produis pas d'analyse, signale l'écart avec les éléments qui le prouvent et demande le bon DCE.
   - **Pièce attendue absente** (RC, DPGF, BPU, cadre de mémoire auxquels renvoient l'AE ou le CCAP) : demande d'abord à l'utilisateur si elle figurait dans le DCE téléchargé. Si non, c'est un défaut du dossier de l'acheteur : mets en tête des questions à l'acheteur la demande de mise en ligne, et signale qu'un report de la date limite peut être demandé si la réponse tarde.
2. Recalcule le score sur **le même barème que l'app** (détail dans `references/app-kartes.md`) : zone, mission, délai avant remise, type d'acheteur, montant. Le score final est donc comparable au pré-score : explique tout écart de plus de 10 points.
3. Ajoute les **points bloquants** que le barème ne voit pas ; chacun peut justifier un No-go même avec un bon score :
   - mission hors compétence (maîtrise d'œuvre, AMO juridique ou financière, programmation culturelle, domaine hors BTP : ouvrages d'art, rivières et hydraulique, portuaire, forêt, déchets) ;
   - compétence ou qualification exigée que Kartes n'a pas (sans cotraitant identifié) ;
   - références minimales exigées que le dossier-type ne permet pas de justifier ;
   - charge : jours estimés incompatibles avec le délai d'exécution ou les autres affaires en cours ;
   - montant estimé au-delà de la capacité ou du plafond de CA que l'utilisateur se fixe (seuils dans l'onglet Paramètres) ;
   - visite obligatoire impossible avant la date limite.
4. Rends l'avis : **Go**, **No-go** (motif pris dans la liste de l'app : hors zone, hors compétence, références insuffisantes, délai trop court, charge, autre) ou **à arbitrer** (score 40 à 59, ou point bloquant levable). Seuils : ≥ 60 Go conseillé ; 40 à 59 à arbitrer ; < 40 No-go.
5. Produis l'**Analyse du DCE** (.docx) dans `01 DCE`, avec la liste des valeurs à reporter dans l'app (blocs Identification, Échéances, Décision) et la rubrique **Pièces à remettre** tirée du RC (et de l'AE ou du CCAP s'ils en exigent d'autres), en marquant « (à signer — manuscrite ou électronique) » chaque pièce que le RC veut signée au dépôt ; ce libellé se colle tel quel dans la liste des pièces de l'app.
6. Termine dans la conversation par un résumé court :

```
KI-2027-004 — Mairie de Rousset
Pré-score 72 → score final 66 / 100 : Go conseillé
Écart : montant estimé connu (15 au lieu de 8), délai plus court qu'annoncé (8 au lieu de 15).
Point de vigilance : visite obligatoire le 20/11.
À saisir dans l'app : score final 66, puis bouton Go.
Fichier : 01 DCE / KI-2027-004 — Analyse du DCE — ind A.docx
```

Puis donne la liste des pièces **dans un bloc de code prêt à coller** dans l'app (fiche › Appel d'offres › Offre › **Coller la liste du DCE**) : une pièce par ligne, sans puce, sous les titres `Candidature` et `Offre` seuls sur leur ligne, intitulés courts et fidèles au RC (cadre imposé, signature, format entre parenthèses si exigé) :

```
Candidature
DC1 et DC2, ou DUME
Attestation d'assurance responsabilité civile professionnelle
Références de moins de 3 ans (RC art. 6.1)
Offre
Acte d'engagement signé
BPU (cadre imposé, format Excel)
Mémoire technique (cadre de réponse imposé)
```

### 2. Questions à l'acheteur

Seulement des questions utiles à la réponse (ambiguïté du CCTP, contradiction entre pièces, données d'entrée manquantes), chacune avec la pièce et l'article concernés. Rappelle la date limite des questions.

### 3. Go — candidature

Les formulaires DC1, DC2 et le DUME sont des formulaires officiels : ne les redessine pas aux couleurs Kartes. Produis un document « Données de candidature » qui liste, champ par champ, ce qu'il faut y saisir (identité de l'EI, SIRET 493 567 796 00021, code APE 7112B, chiffre d'affaires, assurance, références), et la liste des attestations demandées par le RC.

### 4. Go — offre

- **Note méthodologique** : plan calqué sur les sous-critères de la valeur technique du RC, dans leur ordre. Pour chaque tranche ou phase : étapes, contenu, livrables, jours. Montre la compréhension du besoin propre à cette opération (site, contraintes, enjeux) plutôt que des généralités.
- **Chiffrage** (.xlsx) : une ligne par tâche, regroupées par tranche ; jours estimés à partir des réunions, visites et livrables demandés par le CCTP ; montant = jours × prix de journée (formule). Vérifie que le total est identique sur l'acte d'engagement, le BPU ou la DPGF et la note.
- **CV et Références** : à partir du dossier-type validé de l'utilisateur (voir `references/app-kartes.md`) ; sélectionne et ordonne selon la consultation, n'ajoute rien.
- **Accord-cadre à bons de commande** (BPU + DQE) : si l'acheteur fournit son BPU Excel, il prime : remplis ses prix unitaires. Chaque prix unitaire = jours estimés pour une unité × prix de journée (une réunion ≈ 0,5 à 0,75 j avec préparation et compte rendu ; un forfait d'étude = jours de la prestation). Avec `scripts/kartes_chiffrage.py`, utilise la clé `bpu` (n° de ligne **de l'acheteur** tel qu'il figure dans son BPU, désignation, unité, jours ou prix, quantité du DQE) : le montant du DQE est le montant de l'offre. Le script écrit aussi `BPU-KI-AAAA-NNN.tsv` : dépose-le avec le .xlsx dans `04 Offre` (l'ancien .tsv part d'abord dans `04 Offre/Archives`) ; dans l'app, le bouton « Importer le BPU du skill » remplit alors le BPU et le DQE en un clic. Vérifie la cohérence des prix entre eux (une journée d'assistance = prix de journée) et que le DQE reste sous le maximum de l'accord-cadre.
- **Accord-cadre à marchés subséquents** (titulaire d'un accord-cadre multi-attributaire, chaque mission remise en concurrence) : pour « prépare l'offre MS-05 de KI-AAAA-NNN », lis la consultation subséquente (fichiers du dossier `04 Offre/MS-05 — <objet>` créé par l'app à la saisie de la consultation, ou texte collé par l'utilisateur), puis produis une **note méthodologique courte** (1 à 3 pages, ciblée sur l'opération) et un **prix** (décomposition en jours × prix de journée, en respectant les prix plafonds du BPU de l'accord-cadre s'il y en a). Nomme les fichiers `KI-AAAA-NNN MS-05 — <Type de document> — ind <lettre>.<ext>` et dépose-les dans le dossier **`04 Offre/MS-05 — <objet>`** que l'app a créé (cherche le sous-dossier de `04 Offre` dont le nom commence par `MS-05`). Le skill ne crée jamais ce dossier : s'il est absent, demande à l'utilisateur de saisir la consultation dans l'app (« + Consultation reçue »), ou dépose à défaut dans `04 Offre`. L'indice précédent part dans `Archives` **à l'intérieur du dossier MS-05** (même règle qu'à l'étape 5 ci-dessous). Dans l'app : fiche › Mission › Planning › bloc **Marchés subséquents** → « Offre remise » avec le montant, puis « Résultat » (gagné : le subséquent devient la tranche `MS-05` du planning ; perdu : rang et prix du titulaire retenu). Dans Qonto : « KI-AAAA-NNN MS-05 » dans « Bon de commande ».
- À reporter dans l'app, onglet **Offre** : tranches, jours par tranche, prix par jour, montant HT (et montant pondéré seulement si l'acheteur compare sur un DQE). En accord-cadre : **Type de marché** = « Accord-cadre à bons de commande » (ou « Accord-cadre à marchés subséquents »), bloc Accord-cadre (durée, reconductions, minimum, maximum) et BPU (bouton « Coller depuis le BPU Excel du DCE ») ; le DQE devient le montant HT.

### 5. Contrôle avant dépôt

Liste à cocher construite depuis l'analyse du DCE : chaque pièce exigée, cohérence des montants, formats, **signatures exigées par le RC** (chaque pièce « à signer » signée sous la bonne forme : image apposée, ou certificat électronique au dépôt — voir « Signature »). Rapproche-la de la liste **Pièces à remettre** de l'app : chaque pièce prête doit y être marquée « prête » (l'app fait passer les pièces prêtes à « déposée » au passage en Déposée). Rappelle de passer l'affaire en **Déposée** dans l'app (montant HT, jours passés à répondre, date de dépôt).

### 6. Résultat — retour d'expérience

À partir de la lettre de rejet (et des motifs obtenus avec le courrier de l'app) : notes par critère Kartes / attributaire, écarts, points faibles, action corrective, pièce-type à améliorer. Tout est formulé pour être recopié dans les onglets **Résultat** et **Enseignements** de l'app.

## Générer les fichiers

```bash
python3 scripts/kartes_docx.py contenu.json "KI-2027-004 — Analyse du DCE — ind A.docx"
python3 scripts/kartes_chiffrage.py chiffrage.json "KI-2027-004 — Chiffrage — ind A.xlsx"
```

Le format JSON est décrit en tête de chaque script. Blocs disponibles : `h1`, `h2`, `h3` (numérotés automatiquement), `p` (avec `**gras**` et `[à compléter]` en rouille), `puces`, `numeros`, `table` (entetes, lignes, largeurs_mm, droite, mono, total), `cases` (liste à cocher), `encadre`, `legende`, `consigne`, `saut`. Une page de garde ardoise s'ajoute avec la clé `couverture` (pour les pièces remises à l'acheteur : note méthodologique) ; les documents internes n'en ont pas.

Après génération, convertis en PDF ou en image pour vérifier la mise en page si un outil le permet ; corrige avant le dépôt.

## Signature

`assets/signature-sdr.png` est la signature manuscrite de Sébastien De Raedt. Deux outils :
- **Pièces rédigées par le skill** : bloc `{"signature": {"lieu": "…", "date": "jj/mm/aaaa"}}` de `kartes_docx.py` (« Fait à…, le… », signature, nom et qualité, en fin de document).
- **Pièces fournies par l'acheteur** (acte d'engagement, DC1, DC2, attestation, BPU, cadre de mémoire… en .docx ou .pdf) : `scripts/kartes_signer.py entree sortie --lieu … --date …` appose la signature sous la zone « Signature du candidat » (ou `--repere "…"`, ou `--page N --x mm --y mm`) dans un **nouveau fichier** `… — signé.docx/.pdf` ; l'original n'est jamais modifié. Un .doc ou un .odt se convertit d'abord en .docx.

**Le RC décide.** À l'analyse du DCE, relève dans le RC (et le CCAP, l'AE) **quelles pièces doivent être signées au dépôt et sous quelle forme**, et note-les dans la rubrique **Pièces à remettre** de l'Analyse du DCE (mention « à signer » + forme) ; reprends cette liste au contrôle avant dépôt.
1. **Le RC exige une pièce signée sans imposer la signature électronique** (« signé », « daté et signé », « signature manuscrite scannée acceptée ») : signe-la, **y compris un formulaire de l'acheteur** (AE, DC1, DC2…), avec `kartes_signer.py` ou le bloc `signature`.
2. **Le RC exige une signature électronique** (certificat qualifié, eIDAS, RGS, PAdES/XAdES, « signature électronique ») : l'image ne vaut pas signature. Ne l'appose pas en guise de signature ; liste les fichiers à signer avec le certificat (outil de la plateforme ou parapheur) au moment du dépôt. Si le RC accepte les deux, préviens l'utilisateur et propose l'image.
3. **Le RC n'exige rien** : signe seulement les pièces qu'il signerait naturellement — lettre de candidature ou d'accompagnement, courriers à l'acheteur, proposition d'honoraires ou devis, attestation sur l'honneur en texte libre. Pas l'AE, le DC1, le DC2 ni le DUME (au dépôt la signature n'est pas exigée ; à l'attribution elle se fait électroniquement).
- Jamais sur les documents internes (analyse du DCE, chiffrage, retour d'expérience), ni sur les CV et les références sauf exigence du RC.
- Lieu : la ville où il signe ; demande-la s'il ne l'a pas indiquée (sinon `[lieu]`). Date : celle du dépôt prévu. Si le formulaire porte déjà « Fait à…, le… », remplis ces champs au lieu d'ajouter une mention (sans `--lieu`/`--date`, le script n'appose que la signature).
- Dis toujours quels fichiers portent la signature, et demande de vérifier la position sur les PDF (un formulaire scanné n'a pas de texte à repérer : le script signe alors en bas à droite de la dernière page).
- Si l'image est absente (skill installé sans elle), le bloc laisse « [signature] » et le script s'arrête : signer à la main.

## Dépôt dans Drive — sans doublon

L'app crée **elle-même** le dossier de chaque affaire et ses sous-dossiers, au fil des statuts. Le skill ne crée aucun de ces dossiers : un dossier créé à côté de ceux de l'app, même avec un nom presque identique, ferait un doublon. **Seule exception** : le sous-dossier **`Archives`**, à l'intérieur d'un sous-dossier d'étape existant (01 à 09) ou d'un dossier de marché subséquent créé par l'app (`04 Offre/MS-05 — …`), pour y ranger les indices remplacés (étape 4 ci-dessous). Détail des recherches dans `references/app-kartes.md`.

1. **Trouver le dossier de l'affaire** : dossier dont le nom commence par le n° (`KI-2027-004 — …`). Un seul résultat attendu. Zéro → demande à l'utilisateur d'ouvrir l'affaire dans l'app, onglet **Pièces** (le dossier se crée au premier dépôt ou au passage de statut) ; plusieurs → arrête-toi et signale-le.
2. **Trouver le sous-dossier** de l'étape (`01 DCE`, `04 Offre`…) dans ce dossier. Absent → l'affaire n'a pas encore le bon statut : dis à l'utilisateur quel passage faire dans l'app (Go crée 03 à 05 ; le résultat crée 06 ; Gagnée crée 07 et 08). Ne le crée pas.
3. **Nommer le fichier** `KI-AAAA-NNN — <Type de document> — ind <lettre>.<ext>`. Liste d'abord les fichiers du sous-dossier **et de son sous-dossier `Archives`** : si le même type existe déjà, prends l'indice suivant (A → B, B → C…) et reporte-le dans le cartouche du document. Ne remplace ni ne supprime jamais un fichier existant.
4. **Déposer** avec le connecteur Google Drive : `parentId` = id du sous-dossier, type MIME .docx ou .xlsx, **conversion en format Google désactivée**.
5. **Archiver l'indice précédent**, seulement **après** le dépôt réussi du nouvel indice : le sous-dossier d'étape ne garde que la dernière version de chaque document (dans `04 Offre`, toujours la dernière note, le dernier chiffrage, le dernier BPU).
   - Cherche le sous-dossier `Archives` **dans** le sous-dossier d'étape (pas ailleurs). Absent → crée-le (type `application/vnd.google-apps.folder`, `parentId` = id du sous-dossier d'étape, nom exact `Archives`). C'est le seul dossier que le skill peut créer.
   - Déplace dans `Archives` (connecteur : mise à jour du fichier, `parentId` = id d'`Archives`) **tous** les fichiers du même type d'un indice antérieur restés dans le sous-dossier d'étape. Le nom du fichier ne change pas ; rien n'est supprimé.
   - Même règle pour le fichier `BPU-KI-AAAA-NNN.tsv` : l'ancien part dans `Archives` avant le dépôt du nouveau (même nom, l'app importe celui du sous-dossier d'étape).
   - Les fichiers déposés par l'utilisateur ou l'acheteur (DCE, courriers, pièces signées) ne sont jamais archivés par le skill : seulement les livrables Kartes à indice (`— ind X`) qu'il remplace.
   - Dis à l'utilisateur ce qui a été archivé (« ind A de la note méthodologique → 04 Offre/Archives »).
6. Sans connecteur Drive : fournis le fichier et indique à l'utilisateur de le déposer depuis l'app, fiche de l'affaire, panneau **Documents**, en choisissant le sous-dossier (l'app évite elle-même les doublons de nom), et de déplacer l'ancien indice dans `Archives` s'il le souhaite.
6. Termine en donnant le chemin : `04 Offre / KI-2027-004 — Note méthodologique — ind A.docx`.

## Fichiers du skill

- `references/app-kartes.md` — statuts, champs de la fiche, barème du pré-score, seuils, arborescence Drive, dossier-type.
- `references/reglementation.md` — repères du Code de la commande publique utiles à la réponse.
- `scripts/kartes_docx.py` — documents Word aux couleurs Kartes.
- `assets/signature-sdr.png` — signature manuscrite (bloc `signature`), à n'utiliser que selon la rubrique « Signature ».
- `scripts/kartes_signer.py` — appose la signature sur un formulaire de l'acheteur (.docx, .pdf) quand le RC l'exige ; nouveau fichier « … — signé ».
- `scripts/kartes_chiffrage.py` — chiffrage Excel avec formules.
- `modeles/source/*.json` — contenu des modèles par étape (01, 04, 05, 06) ; `modeles/*.docx|xlsx` — modèles validés par l'utilisateur.
- `assets/` — logos de la charte (ne pas modifier).
