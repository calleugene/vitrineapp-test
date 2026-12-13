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
  ListChecks,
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
import { photo } from '@/components/ProductMockup';
import { LeadForm } from '@/components/LeadForm';

const nav = [
  ['О продукте', 'product'],
  ['Редактор', 'features'],
  ['Как это работает', 'how-it-works'],
  ['С чего начать', 'start'],
  ['Цены', 'prices'],
  ['Вопросы', 'faq'],
];
const pricingPlans = [
  {
    name: 'Бесплатный',
    price: '0 ₽',
    features: [
      'До 3 экспонатов для создания и редактирования',
      '1 000 просмотров в месяц на музей',
      'QR-коды работают, пока есть просмотры в квоте',
      'Созданные материалы сохраняются',
    ],
  },
  {
    name: 'Плюс',
    price: 'Цена будет объявлена',
    featured: true,
    features: [
      'До 300 экспонатов',
      'Редактирование без ограничений',
      'Просмотры без ограничений',
      'Экспонаты всегда открываются по QR-коду независимо от посещаемости',
      'Созданные материалы сохраняются',
    ],
  },
  {
    name: 'Продвинутый',
    price: 'Цена будет объявлена',
    features: [
      'Создание и редактирование экспонатов без ограничений',
      'Просмотры без ограничений и доступ по QR-коду',
      'Статистика просмотров и прохождения маршрутов',
      'Выгрузка отчётов в XLSX и CSV',
      'Созданные материалы сохраняются',
    ],
  },
] as const;
type PricingPlan = (typeof pricingPlans)[number]['name'];
type Waitlist = (source: string, plan?: PricingPlan) => void;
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
        <h1 id="hero-heading">
          Конструктор интерактивных экспозиций<br />
          <em>для музеев и выставок</em>
        </h1>
        <p className="hero-description">
          Соберите историю экспоната из рассказа, фотографий, видео и вопросов.
          Разместите QR-код рядом с предметом, чтобы посетители могли открыть историю в зале.
        </p>
        <div className="hero-actions">
          <Button onClick={() => onWaitlist('hero')}>Запросить демонстрацию</Button>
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
function MuseumProblem() {
  return (
    <section className="section museum-problem" aria-labelledby="problem-heading">
      <div className="container reveal">
        <div className="section-copy">
          <h2 id="problem-heading">Обновляйте маршрут <em>силами музея</em></h2>
        </div>
        <div className="museum-problem-copy">
          <p>К открытию выставки меняется список экспонатов, появляются новые фотографии и уточняются подписи. Если маршрут ведёт подрядчик, даже небольшую правку приходится согласовывать отдельно.</p>
          <p>В «Витрине» методист сам обновляет материалы и публикует маршрут в редакторе. По статистике в кабинете команда видит, какие истории открывают посетители.</p>
        </div>
      </div>
    </section>
  );
}

function ProductValue() {
  return (
    <section id="product" className="section product-value" aria-labelledby="product-heading">
      <div className="container value-layout reveal">
        <div className="section-copy">
          <h2 id="product-heading">Что посетитель увидит <em>за QR-кодом</em></h2>
        </div>
        <div className="value-grid">
          <FeatureCard icon={FileText} title="История предмета">
            Покажите, как выглядел предмет раньше, и расскажите, кто им пользовался. Дополните рассказ архивными снимками или фотографиями деталей.
          </FeatureCard>
          <FeatureCard icon={ListChecks} title="Вопрос у экспоната">
            Предложите угадать назначение незнакомого предмета. Когда посетитель выберет ответ, покажите объяснение.
          </FeatureCard>
          <FeatureCard icon={Box} title="Экспонат в 3D">
            Добавьте 3D-модель, которую можно повернуть на телефоне. Так посетитель увидит, например, клеймо на дне сосуда.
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
function EditorDemo({ onWaitlist }: { onWaitlist: Waitlist }) {
  return (
    <section id="features" className="section editor-section">
      <div className="container reveal">
        <div className="section-top">
          <div>
            <h2>Редактор маршрутов</h2>
            <p>
              Соберите маршрут в кабинете методиста и проверьте, как его увидят посетители.
            </p>
          </div>
          <Button variant="outline-button" onClick={() => onWaitlist('demo-modal')}>
            Запросить демонстрацию
          </Button>
        </div>
        <div className="experience-panels">
          <article>
            <span className="experience-label">ДЛЯ КОМАНДЫ МУЗЕЯ</span>
            <h3>Кабинет методиста</h3>
            <p>Здесь музей собирает и публикует маршруты.</p>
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
  { icon: QrCode, title: 'Опубликуйте маршрут', text: 'После публикации маршрут станет доступен по ссылке и QR-коду.' },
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
            <h2 id="start-heading">Как запустить первый маршрут</h2>
            <p>Начните с нескольких экспонатов из одного зала.</p>
          </div>
          <Button onClick={() => onWaitlist('getting-started')}>Запросить демонстрацию</Button>
        </div>
        <div className="start-grid">
          <article>
            <FileText size={26} aria-hidden="true" />
            <h3>Что подготовить</h3>
            <p>Выберите тему и подберите экспонаты. Для первого маршрута хватит текстов и фотографий, которые музей вправе опубликовать. Если у вас есть аудио или видео, добавьте их к рассказу.</p>
          </article>
          <article>
            <UsersRound size={26} aria-hidden="true" />
            <h3>Кто готовит маршрут</h3>
            <p>Методист или куратор собирает маршрут. Коллеги проверяют тексты и последовательность показа экспонатов.</p>
          </article>
        </div>
      </div>
    </section>
  );
}
const featuredCodes = ['0AYIC', 'LREYV', 'H1V04'];

type PublicExhibit = {
  public_code: string;
  title: string;
  short_description?: string;
  cover_url?: string;
  status: string;
  visibility: string;
};

function ExhibitStories() {
  const [exhibits, setExhibits] = useState<PublicExhibit[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const museumId = 'mus_4598ebe4b3c7e346b32acb8b8a1b570d';
    fetch(`/api/artifacts/api/v1/public/museums/${museumId}/artifacts`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) return;
        const { artifacts }: { artifacts: PublicExhibit[] } = await response.json();
        if (!Array.isArray(artifacts) || controller.signal.aborted) return;
        setExhibits(featuredCodes.flatMap((code) =>
          artifacts.filter((item) =>
            item.public_code === code && item.status === 'published' && item.visibility === 'public'
          )
        ));
      })
      .catch(() => {
        // The catalogue link is available even when the API fails.
      });
    return () => controller.abort();
  }, []);

  return (
    <section id="stories" className="section story-section" aria-labelledby="stories-heading">
      <div className="container reveal">
        <div className="section-top">
          <div>
            <h2 id="stories-heading">Примеры историй об экспонатах</h2>
            <p>Истории из каталога «Витрины» открываются так же, как по QR-коду у экспоната.</p>
          </div>
          <a className="text-link" href="/museums">
            Каталог музеев <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        {exhibits.length > 0 && (
          <div className="published-stories">
            {exhibits.map((exhibit) => (
              <a className="image-card" key={exhibit.public_code} href={`/exhibits/${exhibit.public_code}`}>
                {exhibit.cover_url && (
                  <div className="image-card-photo">
                    <img src={exhibit.cover_url} alt="" loading="lazy" />
                  </div>
                )}
                <div className="image-card-copy">
                  <span>Луговой парк</span>
                  <h3>{exhibit.title}</h3>
                  {exhibit.short_description && <p>{exhibit.short_description}</p>}
                </div>
              </a>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Pricing({ onWaitlist }: { onWaitlist: Waitlist }) {
  return (
    <section id="prices" className="section pricing-section" aria-labelledby="prices-heading">
      <div className="container reveal">
        <div className="pricing-heading">
          <h2 id="prices-heading">Стоимость</h2>
          <p>Оставьте почту, чтобы узнать, когда откроется доступ к выбранному тарифу.</p>
        </div>
        <div className="waitlist-plans">
          {pricingPlans.map((plan) => (
            <article
              key={plan.name}
              className={'featured' in plan ? 'waitlist-plan featured-plan' : 'waitlist-plan'}
            >
              <h3>{plan.name}</h3>
              <p className="waitlist-plan-price">{plan.price}</p>
              <ul className="waitlist-plan-features">
                {plan.features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
              <button
                type="button"
                className={'featured' in plan ? 'button' : 'button outline-button'}
                aria-label={`Лист ожидания тарифа «${plan.name}»`}
                onClick={() => onWaitlist('pricing', plan.name)}
              >
                Лист ожидания
              </button>
            </article>
          ))}
        </div>
        <div className="pricing-rules">
          <details>
            <summary>Как работает квота на бесплатном тарифе</summary>
            <p>Квота в 1 000 просмотров общая для всех экспонатов музея. Засчитывается первое успешное открытие каждого экспоната за сеанс. Перезагрузки страницы и ошибки загрузки не учитываются.</p>
            <p>В кабинете методиста будет счётчик просмотров и предупреждения при достижении 80 % и 100 % квоты.</p>
            <p>Квота обновляется первого числа каждого месяца в 00:00 по Москве. После подключения платного тарифа ограничение снимается сразу.</p>
          </details>
          <details>
            <summary>Что увидит посетитель после 1 000 просмотров</summary>
            <p>Вместо экспоната откроется карточка музея с кнопками «О музее» и «Другие музеи».</p>
            <blockquote>
              <strong>Экспонат временно недоступен</strong>
              <p>Если вы сейчас в музее, обратитесь к сотрудникам зала. Вы также можете посмотреть другие музеи в «Витрине».</p>
            </blockquote>
          </details>
          <details>
            <summary>Что сохранится после окончания платного тарифа</summary>
            <p>Все материалы остаются в кабинете. Редактировать можно три последних созданных экспоната, остальные доступны для просмотра.</p>
            <p>Ранее напечатанные QR-коды продолжают работать, пока есть просмотры в общей квоте музея.</p>
          </details>
        </div>
      </div>
    </section>
  );
}

const faqs = [
  [
    'Что нужно посетителю, чтобы открыть маршрут?',
    'Достаточно телефона с интернетом. Отсканируйте QR-код или перейдите по ссылке, и маршрут откроется в браузере.',
  ],
  [
    'Нужен ли разработчик?',
    'Методист или куратор собирает и публикует маршрут в редакторе без программирования.',
  ],
  [
    'Можно ли встроить историю на свой сайт?',
    'Да. В меню опубликованного экспоната выберите «Встроить на сайт». Скопируйте код и вставьте его на нужную страницу.',
  ],
  [
    'Кто готовит содержание маршрута?',
    'Команда музея выбирает тему и экспонаты, готовит тексты, фотографии и другие материалы.',
  ],
  [
    'Как опубликовать маршрут?',
    'Опубликуйте маршрут в кабинете методиста. Поделитесь ссылкой или разместите QR-код рядом с экспонатом.',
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
            Если остались вопросы, напишите нам на{' '}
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
            Покажем, как собрать маршрут в редакторе и открыть его на телефоне. Обсудим, с каких материалов вашей выставки можно начать.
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
function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <a className="wordmark" href="#top">
              <img src={`${import.meta.env.BASE_URL}brand-mark.svg`} alt="Витрина" />
            </a>
            <p>
              Редактор маршрутов и интерактивных экспонатов для музеев.
            </p>
          </div>
          <div className="footer-column">
            <h3>Продукт</h3>
            <a href="#features">Редактор</a>
            <a href="#stories">Примеры</a>
            <a href="#prices">Цены</a>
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
export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [leadContext, setLeadContext] = useState<{
    source: string;
    plan?: PricingPlan;
  }>({ source: 'final-cta' });
  const trigger = useRef<HTMLElement | null>(null);
  const waitlist: Waitlist = (source, plan) => {
    if (!isModalOpen) trigger.current = document.activeElement as HTMLElement;
    setLeadContext({ source, plan });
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
        <MuseumProblem />
        <ProductValue />
        <Scenarios />
        <EditorDemo onWaitlist={waitlist} />
        <HowItWorks />
        <ExhibitStories />
        <GettingStarted onWaitlist={waitlist} />
        <Pricing onWaitlist={waitlist} />
        <FAQ />
        <FinalCTA onWaitlist={waitlist} />
      </main>
      <Footer />
      <Dialog
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
      >
        <DialogContent
          className="vitrina-dialog"
          showCloseButton={false}
          finalFocus={trigger}
        >
          <DialogClose className="dialog-close" aria-label="Закрыть окно">
            <X size={21} />
          </DialogClose>
          <DialogTitle className="dialog-heading">
            {leadContext.plan ? `Лист ожидания тарифа «${leadContext.plan}»` : 'Демонстрация «Витрины»'}
          </DialogTitle>
          <DialogDescription className="dialog-description">
            {leadContext.plan
              ? 'Оставьте почту. Напишем, когда откроется доступ к тарифу.'
              : 'Укажите почту. Напишем, чтобы договориться о показе редактора и обсудить ваш первый маршрут.'}
          </DialogDescription>
          <LeadForm
            intent={leadContext.plan ? 'waitlist' : 'demo'}
            source={leadContext.source}
            plan={leadContext.plan}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
