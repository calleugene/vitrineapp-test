import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  QrCode,
  Layers3,
  Menu,
  X,
  ChevronDown,
  MapPin,
  FileText,
  UsersRound,
  Pencil,
  Link2,
  Plus,
  Mail,
  Image as ImageIcon,
  Headphones,
  Route,
  type LucideIcon,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from '@/components/ui/accordion';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { photo } from '@/components/ProductMockup';
import { LeadForm } from '@/components/LeadForm';

const nav = [
  ['О продукте', 'product'],
  ['Редактор', 'features'],
  ['Как это работает', 'how-it-works'],
  ['С чего начать', 'start'],
  ['Вопросы', 'faq'],
];
type ModalKind = 'demo' | 'story';
type OpenModal = (kind: ModalKind, exhibitId?: string) => void;
type Waitlist = (source: string) => void;
function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <p className="section-label">
      <span />
      {children}
    </p>
  );
}
function Button({
  children,
  onClick,
  variant = '',
  className = '',
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: string;
  className?: string;
}) {
  return (
    <button className={`button ${variant} ${className}`} onClick={onClick}>
      {children}
      <ArrowRight aria-hidden="true" />
    </button>
  );
}
function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
        menuRef.current?.focus();
      }
    };
    const resize = () => {
      if (window.innerWidth > 900) setMenuOpen(false);
    };
    window.addEventListener('keydown', close);
    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('resize', resize);
    };
  }, [menuOpen]);
  return (
    <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="container header-inner">
        <a href="#top" className="wordmark" aria-label="Витрина — начало">
          <img src={`${import.meta.env.BASE_URL}brand-mark.svg`} alt="" />
        </a>
        <nav
          id="main-navigation"
          className={menuOpen ? 'navigation is-open' : 'navigation'}
          aria-label="Основная навигация"
        >
          {nav.map(([label, id]) => (
            <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
        </nav>
        <a
          className="button header-cta"
          href="/methodist/"
        >
          Кабинет методиста
          <ArrowUpRight aria-hidden="true" size={16} />
        </a>
        <button
          ref={menuRef}
          className="menu-button"
          aria-label={menuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={menuOpen}
          aria-controls="main-navigation"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
function Hero({ onWaitlist }: { onWaitlist: Waitlist }) {
  return (
    <section className="hero container" aria-labelledby="hero-heading">
      <div className="hero-copy">
        <SectionLabel>МУЗЕЙ БЛИЖЕ, ЧЕМ КАЖЕТСЯ</SectionLabel>
        <h1 id="hero-heading">
          Цифровые маршруты<br />
          <em>для музеев</em>
        </h1>
        <p className="hero-description">
          Соберите маршрут по выставке в визуальном редакторе. Добавьте к экспонатам
          тексты, фотографии, аудио и видео. Посетители откроют маршрут по QR-коду
          в браузере телефона.
        </p>
        <div className="hero-actions">
          <Button onClick={() => onWaitlist('hero')}>Запросить демонстрацию</Button>
          <a className="video-button" href="#stories">
            Посмотреть примеры
          </a>
        </div>
      </div>
      <div className="hero-visual">
        <img
          className="hero-photo"
          src={photo('hero-museum')}
          alt="Смартфон в руке посетителя рядом со статуей в музейном зале"
          width={1536}
          height={1024}
          fetchPriority="high"
        />
        <div className="floating-card">
          <span className="round-icon">
            <QrCode aria-hidden="true" size={20} />
          </span>
          <div>
            <small>QR-код у экспоната</small>
            <strong>Открывает историю</strong>
          </div>
          <ArrowUpRight aria-hidden="true" size={18} />
        </div>
        <div className="route-card">
          <MapPin aria-hidden="true" size={18} />
          <span>
            Маршрут по залу<strong>От одного экспоната к следующему</strong>
            <small>
              В браузере <ArrowRight aria-hidden="true" size={12} />
            </small>
          </span>
        </div>
      </div>
      <div className="hero-features">
        {[
          { icon: Box, label: 'Редактор без кода' },
          { icon: Layers3, label: 'Кабинет методиста' },
          { icon: QrCode, label: 'Ссылка или QR-код' },
          { icon: Route, label: 'Без установки приложения' },
        ].map(({ icon: Icon, label }) => (
          <span key={label}>
            <Icon aria-hidden="true" size={19} />
            {label}
          </span>
        ))}
      </div>
      <div className="hero-bottom">
        <a href="#product" aria-label="Узнать о продукте">
          <ChevronDown size={18} />
        </a>
      </div>
    </section>
  );
}
function FeatureCard({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <article className="feature-card">
      <Icon aria-hidden="true" size={25} />
      <h3>{title}</h3>
      <p>{children}</p>
    </article>
  );
}
function ProductValue() {
  return (
    <section id="product" className="section product-value">
      <div className="container value-layout reveal">
        <div className="section-copy">
          <h2>
            Что можно сделать<br />
            <em>в «Витрине»</em>
          </h2>
        </div>
        <div className="value-grid">
          <FeatureCard icon={FileText} title="Собрать маршрут">
            Выберите экспонаты и задайте порядок, в котором их увидит посетитель.
          </FeatureCard>
          <FeatureCard icon={QrCode} title="Разместить QR-код в зале">
            Распечатайте QR-код и разместите его рядом с экспонатом или у входа.
          </FeatureCard>
          <FeatureCard
            icon={Route}
            title="Поделиться ссылкой"
          >
            Добавьте ссылку на маршрут на сайт музея или в анонс выставки.
          </FeatureCard>
          <FeatureCard icon={UsersRound} title="Подготовить авторский рассказ">
            Методист или куратор сам выбирает, о чём рассказать и какие материалы показать.
          </FeatureCard>
        </div>
      </div>
    </section>
  );
}
const scenarios = [
  {
    icon: Box,
    title: 'Постоянная экспозиция',
    text: 'Помогите посетителям рассмотреть детали, которые легко пропустить при обходе залов.',
  },
  {
    icon: Pencil,
    title: 'Временная выставка',
    text: 'Добавьте к выставке комментарии куратора о выборе работ и замысле экспозиции.',
  },
  {
    icon: Link2,
    title: 'Тематический маршрут',
    text: 'Соберите экспонаты из разных залов по одной теме, эпохе или биографии.',
  },
];
function Scenarios() {
  return (
    <section className="section problems">
      <div className="container problem-layout reveal">
        <div className="section-copy">
          <h2>Для каких экспозиций <em>подойдёт маршрут</em></h2>
        </div>
        <div className="problem-grid">
          {scenarios.map(({ icon: Icon, title, text }) => (
            <article key={title}>
              <span className="problem-icon">
                <Icon aria-hidden="true" size={23} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
function EditorDemo({ open }: { open: OpenModal }) {
  return (
    <section id="features" className="section editor-section">
      <div className="container reveal">
        <div className="section-top">
          <div>
            <h2>Редактор маршрутов</h2>
            <p>
              Добавляйте текст, фото, аудио и видео в готовые блоки.
            </p>
          </div>
          <Button variant="outline-button" onClick={() => open('demo')}>
            Запросить демонстрацию
          </Button>
        </div>
        <div className="experience-panels">
          <article>
            <span className="experience-label">ДЛЯ КОМАНДЫ МУЗЕЯ</span>
            <h3>Кабинет методиста</h3>
            <p>Добавьте экспонаты, проверьте, как маршрут выглядит на телефоне, и опубликуйте его.</p>
            <a className="text-link" href="/methodist/">Открыть кабинет <ArrowUpRight size={18} aria-hidden="true" /></a>
          </article>
          <article>
            <span className="experience-label">ДЛЯ ПОСЕТИТЕЛЯ</span>
            <h3>Каталог музеев</h3>
            <p>Выберите музей и откройте опубликованные маршруты и истории экспонатов.</p>
            <a className="text-link" href="/museums">Открыть каталог <ArrowUpRight size={18} aria-hidden="true" /></a>
          </article>
        </div>
        <figure className="service-photo-wrap">
          <img
            className="service-photo"
            src={photo('service-in-museum')}
            alt="Посетитель держит смартфон рядом с картиной и QR-кодом"
            width={1536}
            height={1024}
            loading="lazy"
          />
          <figcaption className="service-photo-caption">
            <span>
              <QrCode size={16} aria-hidden="true" />
              Так посетитель открывает историю у экспоната
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
const steps = [
  { icon: FileText, title: 'Выберите экспонаты', text: 'Определите порядок и соберите материалы для каждой остановки.' },
  { icon: Route, title: 'Проверьте маршрут', text: 'Посмотрите на телефоне, как открываются тексты, фото и записи.' },
  { icon: QrCode, title: 'Опубликуйте маршрут', text: 'После проверки откройте доступ посетителям.' },
  {
    icon: UsersRound,
    title: 'Поделитесь маршрутом',
    text: 'Разместите QR-код в зале или отправьте ссылку.',
  },
];
function HowItWorks() {
  return (
    <section id="how-it-works" className="section how-section">
      <div className="container reveal">
        <div className="center-heading">
          <h2>Как опубликовать маршрут</h2>
        </div>
        <div className="steps">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <article className="step" key={title}>
              <div className="step-top">
                <span>0{i + 1}</span>
                <Icon aria-hidden="true" size={23} />
              </div>
              <div className="step-rule">
                <span />
              </div>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
function GettingStarted({ onWaitlist }: { onWaitlist: Waitlist }) {
  return (
    <section id="start" className="section start-section" aria-labelledby="start-heading">
      <div className="container reveal">
        <div className="section-top">
          <div>
            <h2 id="start-heading">Подготовьте первый маршрут</h2>
            <p>Возьмите несколько экспонатов из одного зала и проверьте маршрут на своём телефоне.</p>
          </div>
          <Button onClick={() => onWaitlist('getting-started')}>Запросить демонстрацию</Button>
        </div>
        <div className="start-grid">
          <article>
            <FileText size={26} aria-hidden="true" />
            <h3>Что подготовить</h3>
            <ul>
              <li>Тему и список экспонатов, которые её раскрывают.</li>
              <li>Тексты и фотографии, которые музей вправе опубликовать.</li>
              <li>Готовые аудиозаписи и видео, если они есть. Для первого маршрута хватит текста и фотографий.</li>
            </ul>
          </article>
          <article>
            <UsersRound size={26} aria-hidden="true" />
            <h3>Кто готовит маршрут</h3>
            <ul>
              <li>Методист или куратор собирает маршрут из материалов музея.</li>
              <li>Коллеги проверяют тексты и порядок показа экспонатов.</li>
            </ul>
          </article>
          <article className="start-next">
            <Mail size={26} aria-hidden="true" />
            <h3>Что будет после заявки</h3>
            <p>Напишем на почту и договоримся о демонстрации. Покажем редактор и обсудим идеи для вашего первого маршрута.</p>
            <p>На встрече расскажем об условиях подключения и стоимости.</p>
            <a href="mailto:hello@vitrineapp.ru">hello@vitrineapp.ru</a>
          </article>
        </div>
      </div>
    </section>
  );
}
const exhibits = [
  {
    image: 'exhibit-landscape',
    category: 'ЖИВОПИСЬ',
    title: 'Тишина у воды',
    description: 'Речной пейзаж',
    icon: Headphones,
  },
  {
    image: 'exhibit-sculpture',
    category: 'СКУЛЬПТУРА',
    title: 'Античный портрет',
    description: 'Мраморный бюст',
    icon: QrCode,
  },
  {
    image: 'exhibit-vase',
    category: 'ДЕКОРАТИВНОЕ ИСКУССТВО',
    title: 'Узор на вазе',
    description: 'Повторяющийся орнамент',
    icon: Box,
  },
];
function ImageCard({ index, open }: { index: number; open: OpenModal }) {
  const { image, category, title, description, icon: Icon } = exhibits[index];
  return (
    <button
      className={`image-card image-card-${index}`}
      onClick={() => open('story', image)}
      aria-label={`Открыть пример «${title}»`}
    >
      <div className="image-card-photo">
        <img
          src={photo(image)}
          alt=""
          width={1024}
          height={1536}
          loading="lazy"
        />
        <span className="image-badge">
          <Icon size={17} aria-hidden="true" />
        </span>
      </div>
      <div className="image-card-copy">
        <span>{category}</span>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
    </button>
  );
}
function ExhibitStories({ open }: { open: OpenModal }) {
  return (
    <section id="stories" className="section story-section">
      <div className="container stories-layout reveal">
        <div className="section-copy">
          <h2>Примеры историй <em>об экспонатах</em></h2>
          <p>
            Покажите деталь крупным планом, добавьте аудиокомментарий или
            предложите посетителю найти что-то на картине.
          </p>
          <button className="text-link" onClick={() => open('story')}>
            Открыть пример
            <ArrowRight size={18} />
          </button>
          <p className="example-note">Демонстрационные материалы «Витрины» с иллюстрациями.</p>
        </div>
        <div className="image-stack">
          {exhibits.map((item, i) => (
            <ImageCard key={item.image} index={i} open={open} />
          ))}
        </div>
      </div>
    </section>
  );
}
const faqs = [
  [
    'Сколько стоит подключение?',
    'Обсудим стоимость на демонстрации. Можно также написать на hello@vitrineapp.ru и рассказать, для какой экспозиции вы готовите маршрут.',
  ],
  [
    'Что подготовить для первого маршрута?',
    'Достаточно темы, списка экспонатов, коротких текстов и фотографий. Готовые аудио и видео можно добавить к отдельным экспонатам.',
  ],
  [
    'Что нужно посетителю, чтобы открыть маршрут?',
    'Достаточно смартфона с браузером и интернетом. Посетитель сканирует QR-код камерой или переходит по ссылке. Установка приложения не требуется.',
  ],
  [
    'Нужен ли разработчик, чтобы собрать маршрут?',
    'Методист или куратор может самостоятельно собрать и опубликовать маршрут в визуальном редакторе.',
  ],
  [
    'Можно ли использовать свои изображения, аудио и видео?',
    'Да. В истории можно добавлять собственные тексты, изображения, аудио и видео. Используйте материалы, на размещение которых у музея есть права.',
  ],
  [
    'Как поделиться опубликованным маршрутом?',
    'Разместите QR-код у входа или рядом с экспонатом. Ссылку на маршрут можно добавить на сайт музея или в анонс выставки.',
  ],
  [
    'Можно ли встроить историю экспоната на сайт музея?',
    'Да. Для опубликованного экспоната в кабинете доступен пункт «Встроить на сайт». Скопируйте код вставки и передайте сотруднику, который поддерживает сайт музея.',
  ],
  [
    'Кто готовит содержание маршрута?',
    'Команда музея выбирает тему и готовит материалы. Методист или куратор собирает из них маршрут и публикует его в «Витрине».',
  ],
  [
    'Можно ли перенести материалы из действующего аудиогида?',
    'Готовые тексты, изображения, аудио и видео можно загрузить в редактор. Если нужен автоматический перенос, напишите нам и укажите, в каком формате хранятся материалы.',
  ],
];
function FAQ() {
  const [expanded, setExpanded] = useState<string[]>([]);
  const all = expanded.length === faqs.length;
  return (
    <section id="faq" className="section faq-section">
      <div className="container faq-layout reveal">
        <div className="section-copy">
          <h2>Частые вопросы</h2>
          <p>
            Другие вопросы можно отправить на{' '}
            <a href="mailto:hello@vitrineapp.ru">hello@vitrineapp.ru</a>.
          </p>
          <Button
            variant="outline-button"
            onClick={() =>
              setExpanded(all ? [] : faqs.map((_, i) => String(i)))
            }
          >
            {all ? 'Свернуть ответы' : 'Развернуть все ответы'}
          </Button>
        </div>
        <Accordion
          className="faq-list"
          multiple
          value={expanded}
          onValueChange={(next) => {
            const added = next.find((value) => !expanded.includes(value));
            setExpanded(added ? [added] : next);
          }}
        >
          {faqs.map(([question, answer], i) => (
            <AccordionItem
              value={String(i)}
              key={question}
              className="faq-item"
            >
              <AccordionTrigger className="faq-trigger">
                <span>{question}</span>
                <span className="faq-plus" aria-hidden="true">
                  <Plus size={16} />
                </span>
              </AccordionTrigger>
              <AccordionContent className="faq-answer">
                <p>{answer}</p>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
function FinalCTA({
  onWaitlist,
}: {
  onWaitlist: Waitlist;
}) {
  return (
    <section
      id="waitlist"
      className="final-cta"
      aria-labelledby="waitlist-heading"
    >
      <img
        className="cta-photo"
        src={photo('museum-cta')}
        alt="Музейный зал с арками и античными скульптурами"
        width={2172}
        height={724}
        loading="lazy"
      />
      <div className="container cta-inner">
        <div className="cta-copy">
          <h2 id="waitlist-heading">
            Посмотрите, как устроена<br />«Витрина»
          </h2>
          <p>
            На демонстрации покажем редактор и маршрут на телефоне. Можно обсудить вашу экспозицию и материалы для первого маршрута.
          </p>
          <Button onClick={() => onWaitlist('final-cta')}>Запросить демонстрацию</Button>
          <p className="cta-note">
            Также можно написать на <a href="mailto:hello@vitrineapp.ru">hello@vitrineapp.ru</a>
          </p>
        </div>
      </div>
    </section>
  );
}
function Footer({
  onWaitlist,
}: {
  onWaitlist: Waitlist;
}) {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="wordmark" href="#top">
              <img src={`${import.meta.env.BASE_URL}brand-mark.svg`} alt="Витрина" />
            </a>
            <p>
              Редактор цифровых маршрутов для музеев и выставок.
            </p>
          </div>
          <div className="footer-column">
            <h3>Продукт</h3>
            <a href="#features">Редактор</a>
            <a href="#stories">Примеры</a>
            <a href="#faq">Частые вопросы</a>
          </div>
          <div className="footer-column">
            <h3>Начать работу</h3>
            <a href="/methodist/">Кабинет методиста</a>
            <a href="/museums">Каталог музеев</a>
            <a href="#start">С чего начать</a>
            <a href="mailto:hello@vitrineapp.ru">Контакты</a>
          </div>
          <div className="footer-column">
            <h3>Документы</h3>
            <a
              href="./legal/politika-obrabotki-personalnyh-dannyh.html"
              target="_blank"
              rel="noreferrer"
            >
              Политика обработки персональных данных
            </a>
            <a
              href="./legal/soglasie-na-obrabotku-personalnyh-dannyh.html"
              target="_blank"
              rel="noreferrer"
            >
              Согласие на обработку персональных данных
            </a>
            <a
              href="./legal/soglasie-na-reklamnye-rassylki.html"
              target="_blank"
              rel="noreferrer"
            >
              Согласие на получение рекламных рассылок
            </a>
          </div>
          <div className="footer-contact">
            <Button onClick={() => onWaitlist('footer')}>Запросить демонстрацию</Button>
            <a href="mailto:hello@vitrineapp.ru">
              <Mail size={17} aria-hidden="true" />
              hello@vitrineapp.ru
            </a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© Витрина, 2026</span>
        </div>
      </div>
    </footer>
  );
}
function StoryExample({ exhibitId }: { exhibitId: string }) {
  return (
    <Tabs defaultValue={exhibitId} className="story-example">
      <TabsList className="story-tabs" aria-label="Истории экспонатов">
        {exhibits.map(({ image, category }) => (
          <TabsTrigger value={image} key={image}>
            {category === 'ДЕКОРАТИВНОЕ ИСКУССТВО'
              ? 'Детали'
              : category === 'ЖИВОПИСЬ'
                ? 'Живопись'
                : 'Скульптура'}
          </TabsTrigger>
        ))}
      </TabsList>
      {exhibits.map(({ image, title, description }, index) => (
        <TabsContent
          value={image}
          key={image}
          className="story-example-content"
        >
          <img src={photo(image)} alt={title} width={1024} height={1536} />
          <div>
            <h3>{title}</h3>
            <p className="story-subtitle">{description}</p>
            <p>
              {
                [
                  'Начните со светлого берега и проследите за изгибом реки. Он ведёт взгляд мимо деревьев в глубину картины.',
                  'Присмотритесь к волосам на мраморном бюсте. Сравните глубокие линии между прядями с гладкой поверхностью лица.',
                  'Найдите повторяющийся мотив на вазе. Проследите, как он меняется от основания к горлышку.',
                ][index]
              }
            </p>
            <div className="story-observation">
              <ImageIcon size={20} />
              <span>
                {
                  [
                    'Где на картине самые тёплые оттенки?',
                    'Какие детали лица подчёркивает свет?',
                    'Где орнамент плотнее всего?',
                  ][index]
                }
              </span>
            </div>
            <p className="sample-disclaimer">
              Демонстрационная история. Изображение создано для примера.
            </p>
          </div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
export default function App() {
  const [modal, setModal] = useState<ModalKind>('demo');
  const [exhibitId, setExhibitId] = useState(exhibits[0].image);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [leadContext, setLeadContext] = useState<{
    source: string;
  }>({ source: 'final-cta' });
  const trigger = useRef<HTMLElement | null>(null);
  const open: OpenModal = (kind, selectedExhibit = exhibits[0].image) => {
    if (!isModalOpen) trigger.current = document.activeElement as HTMLElement;
    if (kind === 'demo') setLeadContext({ source: 'demo-modal' });
    if (kind === 'story') setExhibitId(selectedExhibit);
    setModal(kind);
    setIsModalOpen(true);
  };
  const waitlist: Waitlist = (source) => {
    if (!isModalOpen) trigger.current = document.activeElement as HTMLElement;
    setLeadContext({ source });
    setModal('demo');
    setIsModalOpen(true);
  };
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
      },
      { threshold: 0.08 },
    );
    document
      .querySelectorAll('.reveal')
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <div id="top" />
      <a className="skip-link" href="#main">
        К содержанию
      </a>
      <Header />
      <main id="main">
        <Hero onWaitlist={waitlist} />
        <ProductValue />
        <Scenarios />
        <EditorDemo open={open} />
        <HowItWorks />
        <ExhibitStories open={open} />
        <GettingStarted onWaitlist={waitlist} />
        <FAQ />
        <FinalCTA onWaitlist={waitlist} />
      </main>
      <Footer onWaitlist={waitlist} />
      <Dialog
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
      >
        <DialogContent
          className={`vitrina-dialog ${modal === 'story' ? 'wide-dialog' : ''}`}
          showCloseButton={false}
          finalFocus={trigger}
        >
          <DialogClose className="dialog-close" aria-label="Закрыть окно">
            <X size={21} />
          </DialogClose>
          <DialogTitle className="dialog-heading">
            {modal === 'demo'
              ? 'Демонстрация «Витрины»'
              : 'Примеры историй об экспонатах'}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            {modal === 'demo'
              ? 'Укажите почту. Напишем, чтобы договориться о показе редактора и обсудить ваш первый маршрут.'
              : 'Выберите экспонат и откройте его историю.'}
          </DialogDescription>
          {modal === 'demo' && <LeadForm intent="demo" source={leadContext.source} />}
          {modal === 'story' && <StoryExample key={exhibitId} exhibitId={exhibitId} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
