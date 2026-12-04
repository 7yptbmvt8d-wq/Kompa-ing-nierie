#!/usr/bin/env python3
"""
Appose la signature manuscrite de Sébastien De Raedt (assets/signature-sdr.png) sur une pièce existante,
quand le règlement de consultation exige qu'elle soit signée : formulaire de l'acheteur (acte d'engagement,
DC1, DC2, attestation, BPU…) en .docx ou en .pdf. L'original n'est jamais modifié : le résultat est écrit
dans un nouveau fichier (« … — signé.docx / .pdf »).

Usage :
    python3 kartes_signer.py entree.docx sortie.docx --lieu "Digne-les-Bains" --date 04/12/2026 [--repere "Signature du candidat"]
    python3 kartes_signer.py entree.pdf  sortie.pdf  --lieu "Digne-les-Bains" --date 04/12/2026 [--repere "Signature"]
    python3 kartes_signer.py entree.pdf  sortie.pdf  --page 3 --x 120 --y 60      # position imposée (mm, depuis le bas à gauche)

Placement :
  - .docx : sous le dernier paragraphe qui contient le repère (par défaut « signature », « cachet et signature »,
    « le candidat », « le titulaire ») ; à défaut, en fin de document.
  - .pdf : sous la dernière occurrence du repère trouvée dans le texte de la page ; à défaut, en bas à droite
    de la dernière page. Toujours vérifier le résultat : un formulaire scanné n'a pas de texte à repérer.
Sans --lieu/--date, seule la signature est apposée (la zone du formulaire porte souvent déjà « Fait à…, le… »).
Une image de signature ne vaut pas signature électronique qualifiée : si le RC l'exige, signer avec le certificat.
"""
import argparse
import io
import os
import sys

ICI = os.path.dirname(os.path.abspath(__file__))
IMAGE = os.path.join(ICI, '..', 'assets', 'signature-sdr.png')
REPERES = ['cachet et signature', 'signature du candidat', 'signature du titulaire', 'signature', 'le candidat', 'le titulaire']
NOM = 'Sébastien De Raedt — Kartes Ingénierie (EI)'


def mention(lieu, date):
    if not lieu and not date:
        return ''
    return 'Fait à %s, le %s' % (lieu or '[lieu]', date or '[date]')


def signer_docx(entree, sortie, lieu, date, repere, largeur_mm):
    from docx import Document
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    from docx.shared import Mm, Pt
    doc = Document(entree)
    reperes = [repere.lower()] if repere else REPERES
    paragraphes = list(doc.paragraphs)
    for t in doc.tables:  # zones de signature souvent dans un tableau
        for ligne in t.rows:
            for c in ligne.cells:
                paragraphes.extend(c.paragraphs)
    cible = None
    for r in reperes:
        trouves = [p for p in paragraphes if r in p.text.lower()]
        if trouves:
            cible = trouves[-1]
            break

    def nouveau_apres(p):
        from copy import deepcopy
        from docx.oxml import OxmlElement
        from docx.text.paragraph import Paragraph
        el = OxmlElement('w:p')
        p._p.addnext(el)
        return Paragraph(el, p._parent)

    if cible is None:
        print('Repère introuvable : signature ajoutée en fin de document (vérifiez la position).')
        base = doc.add_paragraph()
    else:
        base = cible
    texte = mention(lieu, date)
    p_img = nouveau_apres(base)
    if texte:
        p_txt = p_img
        p_txt.add_run(texte).font.size = Pt(10)
        p_img = nouveau_apres(p_txt)
    p_img.alignment = WD_ALIGN_PARAGRAPH.LEFT if cible is not None else WD_ALIGN_PARAGRAPH.RIGHT
    p_img.add_run().add_picture(IMAGE, width=Mm(largeur_mm))
    p_nom = nouveau_apres(p_img)
    p_nom.alignment = p_img.alignment
    p_nom.add_run(NOM).font.size = Pt(9)
    doc.save(sortie)
    return 'sous « %s »' % cible.text.strip()[:60] if cible is not None else 'en fin de document'


def position_repere_pdf(lecteur, reperes):
    """(index de page, x, y) en points de la dernière occurrence d'un repère, ou None."""
    for r in reperes:
        trouve = None
        for i, page in enumerate(lecteur.pages):
            hits = []

            def visiteur(texte, cm, tm, fd, fs, hits=hits):
                if texte and r in texte.lower():
                    hits.append((tm[4], tm[5]))
            try:
                page.extract_text(visitor_text=visiteur)
            except Exception:
                continue
            if hits:
                trouve = (i, hits[-1][0], hits[-1][1])
        if trouve:
            return trouve
    return None


def signer_pdf(entree, sortie, lieu, date, repere, largeur_mm, page_imposee, x_mm, y_mm):
    from pypdf import PdfReader, PdfWriter
    from reportlab.lib.units import mm
    from reportlab.lib.utils import ImageReader
    from reportlab.pdfgen import canvas
    lecteur = PdfReader(entree)
    img = ImageReader(IMAGE)
    iw, ih = img.getSize()
    largeur = largeur_mm * mm
    hauteur = largeur * ih / iw
    if page_imposee:
        idx, x, y, ou = page_imposee - 1, x_mm * mm, y_mm * mm, 'à la position imposée'
    else:
        pos = position_repere_pdf(lecteur, [repere.lower()] if repere else REPERES)
        if pos:
            idx, x, y = pos[0], pos[1], pos[2] - hauteur - 6 * mm
            ou = 'sous le repère, page %d' % (idx + 1)
        else:
            idx = len(lecteur.pages) - 1
            pg = lecteur.pages[idx]
            x, y = float(pg.mediabox.width) - largeur - 25 * mm, 30 * mm
            ou = 'en bas à droite de la dernière page (repère introuvable : vérifiez)'
    pg = lecteur.pages[idx]
    l, h = float(pg.mediabox.width), float(pg.mediabox.height)
    x = max(10 * mm, min(x, l - largeur - 10 * mm))
    y = max(12 * mm, min(y, h - hauteur - 10 * mm))
    tampon = io.BytesIO()
    c = canvas.Canvas(tampon, pagesize=(l, h))
    texte = mention(lieu, date)
    if texte:
        c.setFont('Helvetica', 9)
        c.drawString(x, y + hauteur + 3 * mm, texte)
    c.drawImage(img, x, y, width=largeur, height=hauteur, mask='auto')
    c.setFont('Helvetica', 8)
    c.drawString(x, y - 3.5 * mm, NOM)
    c.save()
    tampon.seek(0)
    calque = PdfReader(tampon).pages[0]
    ecrivain = PdfWriter()
    for i, p in enumerate(lecteur.pages):
        if i == idx:
            p.merge_page(calque)
        ecrivain.add_page(p)
    with open(sortie, 'wb') as f:
        ecrivain.write(f)
    return ou


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('entree'); a.add_argument('sortie')
    a.add_argument('--lieu'); a.add_argument('--date'); a.add_argument('--repere')
    a.add_argument('--largeur', type=float, default=40, help='largeur de la signature en mm (40)')
    a.add_argument('--page', type=int); a.add_argument('--x', type=float); a.add_argument('--y', type=float)
    o = a.parse_args()
    if not os.path.exists(IMAGE):
        sys.exit('Signature absente (assets/signature-sdr.png) : skill installé sans la signature, signer à la main.')
    if os.path.abspath(o.entree) == os.path.abspath(o.sortie):
        sys.exit('La sortie doit être un nouveau fichier : l\'original n\'est jamais modifié.')
    ext = os.path.splitext(o.entree)[1].lower()
    if ext == '.docx':
        ou = signer_docx(o.entree, o.sortie, o.lieu, o.date, o.repere, o.largeur)
    elif ext == '.pdf':
        imposee = o.page if (o.page and o.x is not None and o.y is not None) else None
        ou = signer_pdf(o.entree, o.sortie, o.lieu, o.date, o.repere, o.largeur, imposee, o.x or 0, o.y or 0)
    else:
        sys.exit('Format non pris en charge : .docx ou .pdf (convertir un .doc ou .odt en .docx d\'abord).')
    print('Signé %s : %s' % (ou, o.sortie))


if __name__ == '__main__':
    main()
