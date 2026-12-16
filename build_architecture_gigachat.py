from pathlib import Path
from math import atan2,cos,sin,pi
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT

ROOT=Path(__file__).parent
OUT=Path(__file__).parent/'Архитектура с GigaChat — CyberNexus.pdf'
FONT=Path('/System/Library/Fonts/Supplemental')
pdfmetrics.registerFont(TTFont('Arial',str(FONT/'Arial.ttf')))
pdfmetrics.registerFont(TTFont('ArialBold',str(FONT/'Arial Bold.ttf')))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='ArialBold',italic='Arial',boldItalic='ArialBold')
W,H=841.89,595.28
C={'bg':'#FCFAFF','ink':'#352A48','muted':'#746882','purple':'#8265B0','line':'#D9CFE5','lav':'#EEE7F8','mint':'#E5F3ED','green':'#507F70','peach':'#FFF0DF','orange':'#AA7439','white':'#FFFFFF','gray':'#F0EFF2'}
c=canvas.Canvas(str(OUT),pagesize=(W,H))
c.setTitle('Архитектура проекта IT Simulator — CyberNexus')
c.setAuthor('CyberNexus: Анпилогова Анна, Мороз Ольга, Щербах Софья, Скубаков Михаил')
c.setSubject('Техническая архитектура, бизнес-процесс и фактический статус API ИИ')

def txt(x,y,text,size=10,color='ink',bold=False):
 c.setFillColor(HexColor(C.get(color,color)));c.setFont('ArialBold' if bold else 'Arial',size);c.drawString(x,H-y-size*.82,text)

def para(x,y,w,text,size=10,color='ink',maxh=None,bold=False):
 st=ParagraphStyle('p',fontName='ArialBold' if bold else 'Arial',fontSize=size,leading=size*1.35,textColor=HexColor(C.get(color,color)),spaceAfter=0,alignment=TA_LEFT)
 p=Paragraph(text,st);_,h=p.wrap(w,1000)
 if maxh is not None: assert h<=maxh+.1,(text,h,maxh)
 p.drawOn(c,x,H-y-h);return h

def box(x,y,w,h,fill='white',stroke='line',dash=False):
 c.setFillColor(HexColor(C[fill]));c.setStrokeColor(HexColor(C[stroke]));c.setLineWidth(.9)
 c.setDash([4,3] if dash else [])
 c.roundRect(x,H-y-h,w,h,12,fill=1,stroke=1);c.setDash([])

def arrow(points,dash=False,color='purple'):
 c.setStrokeColor(HexColor(C[color]));c.setFillColor(HexColor(C[color]));c.setLineWidth(1.25);c.setDash([4,3] if dash else [])
 p=c.beginPath();p.moveTo(points[0][0],H-points[0][1])
 for x,y in points[1:]: p.lineTo(x,H-y)
 c.drawPath(p);c.setDash([])
 (x0,y0),(x,y)=points[-2:];a=atan2(y-y0,x-x0);l=5
 p=c.beginPath();p.moveTo(x,H-y);p.lineTo(x-l*cos(a-pi/7),H-(y-l*sin(a-pi/7)));p.lineTo(x-l*cos(a+pi/7),H-(y-l*sin(a+pi/7)));p.close();c.drawPath(p,fill=1,stroke=0)

def header(k,title,subtitle):
 c.setFillColor(HexColor(C['bg']));c.rect(0,0,W,H,fill=1,stroke=0)
 txt(36,24,'CYBERNEXUS  /  IT SIMULATOR',10,'purple',True)
 txt(36,48,title,25,bold=True)
 txt(36,82,subtitle,10,'muted')
 txt(766,27,k,10,'muted')

def footer(page):
 c.setStrokeColor(HexColor(C['line']));c.setLineWidth(.6);c.line(36,36,W-36,36)
 txt(36,H-27,'Хакатонный прототип  •  Состояние проекта: 15 декабря 2026',8,'muted')
 txt(754,H-27,f'{page} / 2',8,'muted')
 c.linkURL('https://cybernexus-game.pages.dev/',(545,17,738,32),relative=0,thickness=0)
 txt(545,H-27,'cybernexus-game.pages.dev',8,'purple')

header('01','Как устроена игра','Front / Client → Backend → Cloud.ru API AI • Интеграция подготовлена, требуется ключ')
# Main three logical blocks
box(36,122,208,212,'lav')
txt(51,136,'01   FRONT / CLIENT',10,'purple',True)
txt(51,158,'Браузер игрока',17,bold=True)
para(51,187,178,'Вертикальный 2D-интерфейс<br/>HTML • CSS • JavaScript • SVG',10,maxh=34)
para(51,229,178,'Студия и гардероб<br/>Форма идеи и этап разработки<br/>Мини-игры и каталог<br/>Магазин, заказы, настройки',10,maxh=65)
para(51,302,178,'Показывает результат сервера.',9,'muted',maxh=14)

box(282,122,262,212,'white','purple')
txt(298,136,'02   BACKEND',10,'purple',True)
txt(298,158,'Серверная логика',17,bold=True)
para(298,187,230,'На сайте: Cloudflare Pages Worker<br/>Локально: Node.js + SQLite',10,maxh=31)
para(298,228,230,'Вход и права доступа<br/>Обработка идеи, модерация<br/>Создание и проверка версии<br/>Проверка прохождений и наград<br/>Покупки, публикации, заказы',10,maxh=76)
para(298,308,230,'API: /api/*  •  ответы в JSON',9,'muted',maxh=14)

box(582,122,224,100,'mint')
txt(597,135,'03   API AI / CLOUD.RU',10,'green',True)
txt(597,155,'GigaChat 4',15,bold=True)
para(597,179,194,'Сюжет, задания, выборы и финалы.<br/>Один запрос, максимум 45 секунд.<br/><b>Ключ хранится на сервере.</b>',9.5,maxh=39)

box(582,243,224,91,'gray','line',True)
txt(597,256,'РЕЗЕРВНЫЙ ГЕНЕРАТОР',10,'muted',True)
para(597,278,194,'Без обращения к внешнему API.<br/>При ошибке или отклонении JSON.<br/><b>О режиме сообщается игроку.</b>',9.5,maxh=40)
# Request / response arrows short gaps
arrow([(244,174),(282,174)]);txt(247,156,'HTTPS',7,'muted')
arrow([(282,213),(244,213)]);txt(248,219,'JSON',7,'muted')
arrow([(544,162),(582,162)]);arrow([(582,197),(544,197)])
arrow([(544,270),(582,270)],True,'muted');arrow([(582,310),(544,310)],True,'muted')

box(282,365,262,74,'peach')
txt(298,378,'БАЗА ДАННЫХ',10,'orange',True)
para(298,399,230,'Cloudflare D1 • привязка DB<br/>Аккаунты, версии, прохождения,<br/>публикации, инвентарь и награды.',9.5,maxh=39)
arrow([(400,334),(400,365)],color='orange');arrow([(425,365),(425,334)],color='orange')
box(36,365,208,74)
para(51,378,178,'<b>Клиент не решает,</b> сколько дать монет и можно ли купить предмет. Эти проверки выполняет сервер.',10,maxh=54)
box(582,365,224,74)
para(597,378,194,'Сплошные стрелки: основной путь.<br/>Пунктир: резерв при ошибке.<br/>Живой вызов требует ключа.',9.5,'muted',maxh=51)

para(36,459,770,'<b>Поток генерации:</b> идея → нормализация и модерация → разбор параметров → сюжет и испытания → проверка JSON → сохранение версии → ответ клиенту.',10.5,maxh=31)
para(36,501,770,'<b>Роли модулей:</b> app.js — интерфейс; api.mjs — сервер; gigachat.mjs — SDK и API Cloud.ru; generator.mjs и activities.mjs — сюжет, механики и проверки. Ответ модели не исполняется как код.',9.5,'muted',maxh=27)
footer(1);c.showPage()

header('02','Путь игрока: от идеи до публикации','Схема бизнес-процесса: действия пользователя, обработка сервером и сохранённый результат')
# Horizontal snake diagram, 3 columns
xs=[36,311,586];bw=220;bh=77

def step(x,y,num,role,title,body,fill='white'):
 box(x,y,bw,bh,fill)
 txt(x+13,y+10,f'{num}   {role}',8,'purple',True)
 txt(x+13,y+28,title,12,bold=True)
 para(x+13,y+47,bw-26,body,9,maxh=27)

step(xs[0],126,'1','ИГРОК + СЕРВЕР','Войти в студию','Регистрация / вход.<br/>Профиль и внешность сохранены.','lav')
step(xs[1],126,'2','ИГРОК','Придумать игру','Тема, герой, цель, описание.<br/>Идея отправляется из формы.','lav')
step(xs[2],126,'3','КЛИЕНТ','Собрать проект','Провода по цвету и клавиши.<br/>Затем запрос POST /api/generate.','lav')
arrow([(256,164),(311,164)]);arrow([(531,164),(586,164)])
arrow([(696,203),(696,263)])

step(xs[2],263,'4','СЕРВЕР','Создать версию','GigaChat → проверка → испытания.<br/>Сохранить проверенный JSON в БД.','mint')
step(xs[1],263,'5','ИГРОК + СЕРВЕР','Пройти и проверить','Три мини-игры + выбор действия.<br/>Решения меняют показатели.','mint')
arrow([(586,301),(531,301)]);arrow([(311,301),(256,301)])
# Decision as a rounded question card, explicit branch labels
box(xs[0],263,bw,bh,'peach')
txt(49,276,'6   РЕШЕНИЕ АВТОРА',8,'orange',True)
txt(49,296,'Нужны изменения?',14,bold=True)
para(49,318,194,'Можно создать новую версию.',9,'muted',maxh=13)
arrow([(146,263),(146,233),(421,233),(421,203)],color='orange')
box(233,222,182,22,'bg','bg');txt(241,228,'Да: изменить идею и повторить',8.5,'orange')
arrow([(146,340),(146,397)],color='orange');txt(156,363,'Нет: опубликовать',9,'orange')

step(xs[0],397,'7','СЕРВЕР','Опубликовать','Проверить автора и пройденную<br/>версию. Добавить её в каталог.','white')
step(xs[1],397,'8','ДРУГОЙ ИГРОК','Открыть из каталога','Выбрать опубликованную игру.<br/>Начать своё прохождение.','white')
step(xs[2],397,'9','СЕРВЕР + КЛИЕНТ','Сохранить результат','Финал, XP и доступная награда.<br/>Обновить игровой профиль.','white')
arrow([(256,435),(311,435)]);arrow([(531,435),(586,435)])

para(36,493,770,'<b>Если запрос отклонён:</b> клиент показывает ошибку; невалидная версия не сохраняется. Публикация доступна только автору после прохождения версии до финала. Повторный запрос не дублирует предусмотренную одноразовую награду.',9,'muted',maxh=26)
para(36,530,770,'<b>Команда CyberNexus:</b> Анпилогова Анна, Мороз Ольга, Щербах Софья, Скубаков Михаил.',9,maxh=13)
footer(2);c.save()
print(OUT)
