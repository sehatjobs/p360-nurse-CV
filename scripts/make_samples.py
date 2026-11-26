"""Builds the fictional sample nurse CVs in samples/. Run: python3 scripts/make_samples.py
All people, numbers and staff details are made up."""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, ListFlowable, ListItem
from docx import Document
from docx.shared import Pt
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), '..', 'samples')
FONTS = '/usr/share/fonts/truetype/liberation/'


# ---------- 1. Text PDF: tidy nurse CV, ICU, a 13-month gap in 2019 ----------
def pdf():
    ss = getSampleStyleSheet()
    h = ParagraphStyle('h', parent=ss['Heading2'], textColor='#1d6b66', spaceBefore=10)
    b = ss['BodyText']
    doc = SimpleDocTemplate(os.path.join(OUT, '1_Siti_Aminah_CV.pdf'), pagesize=A4, title='Resume Siti Aminah')

    def bullets(items):
        return ListFlowable([ListItem(Paragraph(i, b)) for i in items], bulletType='bullet', leftIndent=14)

    doc.build([
        Paragraph('<b>SITI AMINAH BINTI AHMAD</b>', ss['Title']),
        Paragraph('Staff Nurse (ICU) | 012-345 6789 | siti.aminah@example.com | Johor Bahru, Johor', b),
        Paragraph('Personal particulars', h),
        Paragraph('Date of birth: 21 June 1993 | Gender: Female | Status: Married | Nationality: Malaysian | Height: 158 cm', b),
        Paragraph('Objective', h),
        Paragraph('Registered Nurse seeking a position in an Intensive Care Unit. Notice period: 1 month.', b),
        Paragraph('Education', h),
        bullets(['2011 - 2014: Diploma in Nursing, Kolej Kejururawatan Johor Bahru',
                 '2022: Post-basic Critical Care Nursing, Kolej Sains Kesihatan Bersekutu Johor Bahru']),
        Paragraph('Professional registration', h),
        bullets(['Malaysia Nursing Board (MNB) - Registration No. R/12345, registered 2 March 2015',
                 'Annual Practising Certificate (APC) 2026 - No. APC 2026/88421']),
        Paragraph('Working experience', h),
        Paragraph('<b>Staff Nurse, Intensive Care Unit (ICU)</b> - Hospital Sultanah Aminah, Johor Bahru (Feb 2020 - Present)', b),
        Paragraph('24-bed general ICU in a 989-bed government tertiary hospital. Nurse-to-patient ratio 1:2.', b),
        bullets(['Care for ventilated and critically ill patients', 'Titrate inotropes and sedation as prescribed',
                 'Assist in central line and arterial line insertion']),
        Paragraph('Cases: post-operative cardiac surgery, sepsis and septic shock, polytrauma, ARDS.', b),
        Paragraph('Equipment: mechanical ventilators (Hamilton C6), infusion and syringe pumps, cardiac monitors, defibrillator, CRRT machine.', b),
        Paragraph('<b>Staff Nurse, Medical Ward</b> - KPJ Johor Specialist Hospital, Johor Bahru (May 2015 - Dec 2018)', b),
        bullets(['Admission and discharge of patients', 'Medication administration and wound care']),
        Paragraph('Languages', h),
        Paragraph('Malay (native), English (good), Mandarin (basic)', b),
        Paragraph('Certificates', h),
        bullets(['Basic Life Support (BLS) - 2025', 'Advanced Cardiac Life Support (ACLS) - 2024']),
        Paragraph('Referee', h),
        Paragraph('Matron Rosnah binti Yusof, ICU, Hospital Sultanah Aminah (available on request)', b),
    ])


# ---------- 2. Word .docx: tables, year-only dates, Singapore job, no height/weight ----------
def word():
    d = Document()
    st = d.styles['Normal']; st.font.name = 'Calibri'; st.font.size = Pt(11)
    d.add_heading('Curriculum Vitae', 0)
    d.add_paragraph('Rajeswari a/p Muniandy, RN, BSc (Hons) Nursing')
    t = d.add_table(rows=0, cols=2); t.style = 'Table Grid'
    for k, v in [('Email', 'rajeswari.m@example.com'), ('Mobile', '+65 8123 4567'), ('Address', 'Blk 221 Tampines Street 23, Singapore'),
                 ('Nationality', 'Malaysian'), ('Age', '31'), ('Languages', 'English, Tamil (mother tongue), Malay')]:
        c = t.add_row().cells; c[0].text = k; c[1].text = v
    d.add_heading('Profile', 1)
    d.add_paragraph('Operating theatre nurse with experience in Malaysia and Singapore, looking to return to Malaysia. Available after 2 months notice.')
    d.add_heading('Employment', 1)
    t = d.add_table(rows=1, cols=4); t.style = 'Table Grid'
    for i, h in enumerate(['Period', 'Hospital', 'Unit / Role', 'Duties']): t.rows[0].cells[i].text = h
    for row in [('2022 - now', 'Mount Elizabeth Novena Hospital, Singapore', 'Operating Theatre / Staff Nurse',
                 'Scrub and circulating nurse for orthopaedic and general surgery; surgical count; instrument preparation'),
                ('2018 - 2021', 'Hospital Raja Permaisuri Bainun, Ipoh', 'Operating Theatre / Jururawat U29',
                 'Scrub nurse for emergency and elective cases; 12 OT suites, 990 beds'),
                ('Jan 2017 - Mar 2018', 'Hospital Seri Manjung, Perak', 'Surgical Ward / Jururawat U29', 'Ward nursing')]:
        c = t.add_row().cells
        for i, v in enumerate(row): c[i].text = v
    d.add_heading('Qualifications', 1)
    for q in ['Bachelor of Science (Hons) in Nursing, Universiti Kebangsaan Malaysia, 2012 - 2016', 'Post-basic Perioperative Nursing, 2020']:
        d.add_paragraph(q, style='List Bullet')
    d.add_heading('Registration', 1)
    d.add_paragraph('Nursing Board Malaysia - Reg. No. 98765 (registered 05/09/2016)', style='List Bullet')
    d.add_paragraph('Singapore Nursing Board - RN registration, PIN 12345678, 01/04/2022', style='List Bullet')
    d.add_heading('Equipment', 1)
    d.add_paragraph('Diathermy, tourniquet, C-arm, laparoscopic tower', style='List Bullet')
    d.save(os.path.join(OUT, '2_Rajeswari_Muniandy_CV.docx'))


# ---------- 3. Phone photo of a printed CV (JPG): tilt, blur, unclear LJM number, not working since Feb 2025 ----------
def photo():
    W, H = 1240, 1754
    page = Image.new('RGB', (W, H), 'white'); dr = ImageDraw.Draw(page)
    reg = ImageFont.truetype(FONTS + 'LiberationSans-Regular.ttf', 26)
    bold = ImageFont.truetype(FONTS + 'LiberationSans-Bold.ttf', 28)
    big = ImageFont.truetype(FONTS + 'LiberationSans-Bold.ttf', 44)
    y = 90

    def line(t, f=reg, gap=38):
        nonlocal y
        dr.text((100, y), t, fill=(25, 25, 25), font=f); y += gap

    line('TAN MEI LING', big, 70)
    line('H/P: 016-778 2041   Email: tanmeiling.rn@example.com')
    line('Ipoh, Perak', gap=60)
    line('PERSONAL', bold, 44)
    line('D.O.B: 08/11/1990    Single    Malaysian    Height 160cm  Weight 52kg', gap=60)
    line('EDUCATION', bold, 44)
    line('2008 - 2011   Diploma in Nursing, Kolej Kejururawatan Ipoh', gap=60)
    line('REGISTRATION', bold, 44)
    line('LJM No. R/7O452   (registered Jan 2012)', gap=60)
    line('EXPERIENCE', bold, 44)
    line('Senior Staff Nurse, CCU, Hospital Raja Permaisuri Bainun (Mar 2016 - Feb 2025)')
    line('  - 12-bed coronary care unit, ratio 1:3')
    line('  - ECG interpretation, post-PCI care, temporary pacing')
    line('  - Cases: ACS, heart failure, arrhythmias', gap=48)
    line('Staff Nurse, Medical Ward, Hospital Taiping (Feb 2012 - Jun 2015)')
    line('  - General medical nursing, 30-bed ward', gap=60)
    line('LANGUAGES', bold, 44)
    line('Mandarin (native), Malay (fluent), English (good)', gap=60)
    line('Notice: Immediate')
    bg = Image.new('RGB', (W + 200, H + 200), (120, 105, 90))
    bg.paste(page, (100, 100))
    img = bg.rotate(-2.2, resample=Image.BICUBIC, fillcolor=(120, 105, 90))
    img = img.filter(ImageFilter.GaussianBlur(0.9)).resize((1100, int(1100 * img.size[1] / img.size[0])))
    img.save(os.path.join(OUT, '3_Tan_Mei_Ling_CV_photo.jpg'), quality=72)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    pdf(); word(); photo(); print('done')
