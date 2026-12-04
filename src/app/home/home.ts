import { AfterViewInit, Component, ElementRef, OnDestroy, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';

const LANDING = 'HOME.LANDING';
const landing = (section: string, key: string): string => `${LANDING}.${section}.${key}`;

@Component({
  selector: 'app-home',
  standalone: true,
  templateUrl: './home.html',
  styleUrls: ['./home.css'],
  imports: [MatIconModule, RouterLink, TranslateModule],
})
export class HomeComponent implements AfterViewInit, OnDestroy {
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly observers: IntersectionObserver[] = [];
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  readonly navItems = [
    { id: 'nosotros', label: landing('NAV', 'NOSOTROS') },
    { id: 'servicios', label: landing('NAV', 'SERVICIOS') },
    { id: 'proceso', label: landing('NAV', 'PROCESO') },
    { id: 'janushub', label: landing('NAV', 'JANUSHUB') },
    { id: 'gobierno', label: landing('NAV', 'GOBIERNO') },
    { id: 'contacto', label: landing('NAV', 'CONTACTO') },
  ];

  readonly aboutChips = [
    { icon: 'autorenew', label: landing('ABOUT', 'CHIP_AUTOMATION') },
    { icon: 'sync', label: landing('ABOUT', 'CHIP_CI') },
    { icon: 'local_shipping', label: landing('ABOUT', 'CHIP_CD') },
    { icon: 'verified', label: landing('ABOUT', 'CHIP_QUALITY') },
    { icon: 'security', label: landing('ABOUT', 'CHIP_SECURITY') },
    { icon: 'visibility', label: landing('ABOUT', 'CHIP_OBSERVABILITY') },
  ];

  readonly missionTiles = [
    { icon: 'speed', label: 'HOME.MISSION_ITEMS.FASTER' },
    { icon: 'verified', label: 'HOME.MISSION_ITEMS.QUALITY' },
    { icon: 'checklist', label: 'HOME.MISSION_ITEMS.STANDARDIZED' },
    { icon: 'devices', label: 'HOME.MISSION_ITEMS.TECH_AGNOSTIC' },
  ];

  readonly services = [
    {
      icon: 'engineering',
      color: '#ef5350',
      title: 'HOME.WHAT_WE_DO_DEVOPS',
      desc: landing('SERVICES', 'DEVOPS_DESC'),
      bullets: ['HOME.WHAT_WE_DO_DEVOPS_ITEMS.CULTURE', 'HOME.WHAT_WE_DO_DEVOPS_ITEMS.ADVICE', landing('SERVICES', 'DEVOPS_B3')],
    },
    {
      icon: 'loop',
      color: '#26c6da',
      title: 'HOME.WHAT_WE_DO_CICD',
      desc: landing('SERVICES', 'CICD_DESC'),
      bullets: ['HOME.WHAT_WE_DO_CICD_ITEMS.PIPELINES', 'HOME.WHAT_WE_DO_CICD_ITEMS.AUTOMATION', 'HOME.WHAT_WE_DO_CICD_ITEMS.SONARQUBE'],
    },
    {
      icon: 'cloud',
      color: '#42a5f5',
      title: 'HOME.WHAT_WE_DO_ENVIRONMENTS',
      desc: landing('SERVICES', 'ENV_DESC'),
      bullets: [
        'HOME.WHAT_WE_DO_ENVIRONMENTS_ITEMS.CLOUD',
        'HOME.WHAT_WE_DO_ENVIRONMENTS_ITEMS.ON_PREM',
        'HOME.WHAT_WE_DO_DATABASES_ITEMS.SQL',
        'HOME.WHAT_WE_DO_DATABASES_ITEMS.NOSQL',
      ],
    },
    {
      icon: 'security',
      color: '#ec407a',
      title: landing('SERVICES', 'VULN_TITLE'),
      desc: landing('SERVICES', 'VULN_DESC'),
      bullets: [landing('SERVICES', 'VULN_B1'), landing('SERVICES', 'VULN_B2')],
    },
    {
      icon: 'update',
      color: '#ffa726',
      title: landing('SERVICES', 'OBS_TITLE'),
      desc: landing('SERVICES', 'OBS_DESC'),
      bullets: [landing('SERVICES', 'OBS_B1'), landing('SERVICES', 'OBS_B2')],
    },
    {
      icon: 'menu_book',
      color: '#ab47bc',
      title: 'HOME.WHAT_WE_DO_GOVERNANCE',
      desc: landing('SERVICES', 'GOV_DESC'),
      bullets: [
        'HOME.WHAT_WE_DO_GOVERNANCE_ITEMS.TEMPLATES',
        'HOME.WHAT_WE_DO_GOVERNANCE_ITEMS.TRAINING',
        landing('SERVICES', 'GOV_B3'),
        landing('SERVICES', 'GOV_B4'),
      ],
    },
    {
      icon: 'swap_horiz',
      color: '#66bb6a',
      title: landing('SERVICES', 'MIGRATION_TITLE'),
      desc: landing('SERVICES', 'MIGRATION_DESC'),
      bullets: [landing('SERVICES', 'MIGRATION_B1'), landing('SERVICES', 'MIGRATION_B2')],
    },
    {
      icon: 'cloud_done',
      color: '#26a69a',
      title: landing('SERVICES', 'CLOUD_TITLE'),
      desc: landing('SERVICES', 'CLOUD_DESC'),
      bullets: [landing('SERVICES', 'CLOUD_B1'), landing('SERVICES', 'CLOUD_B2')],
    },
    {
      icon: 'code',
      color: '#7e57c2',
      title: landing('SERVICES', 'IAC_TITLE'),
      desc: landing('SERVICES', 'IAC_DESC'),
      bullets: [landing('SERVICES', 'IAC_B1'), landing('SERVICES', 'IAC_B2')],
    },
  ];

  readonly modelLeft = [
    { icon: 'miscellaneous_services', cls: 'cyan', title: landing('MODEL', 'SPECIAL_TITLE'), desc: landing('MODEL', 'SPECIAL_DESC'), detail: landing('MODEL', 'SPECIAL_DETAIL') },
    { icon: 'shield', cls: 'red', title: landing('MODEL', 'SECURITY_TITLE'), desc: landing('MODEL', 'SECURITY_DESC'), detail: landing('MODEL', 'SECURITY_DETAIL') },
  ];

  readonly modelRight = [
    { icon: 'person_search', cls: 'green', title: landing('MODEL', 'SPECIALISTS_TITLE'), desc: landing('MODEL', 'SPECIALISTS_DESC'), detail: landing('MODEL', 'SPECIALISTS_DETAIL') },
    { icon: 'dns', cls: 'amber', title: landing('MODEL', 'PLATFORM_TITLE'), desc: landing('MODEL', 'PLATFORM_DESC'), detail: landing('MODEL', 'PLATFORM_DETAIL') },
  ];

  readonly steps = [
    {
      icon: 'campaign',
      name: landing('PROCESS', 'S1_NAME'),
      sub: landing('PROCESS', 'S1_SUB'),
      desc: landing('PROCESS', 'S1_DESC'),
      bullets: [landing('PROCESS', 'S1_B1'), landing('PROCESS', 'S1_B2')],
    },
    {
      icon: 'manage_search',
      name: landing('PROCESS', 'S2_NAME'),
      sub: landing('PROCESS', 'S2_SUB'),
      desc: landing('PROCESS', 'S2_DESC'),
      bullets: [landing('PROCESS', 'S2_B1'), landing('PROCESS', 'S2_B2'), landing('PROCESS', 'S2_B3')],
    },
    {
      icon: 'alt_route',
      name: landing('PROCESS', 'S3_NAME'),
      sub: landing('PROCESS', 'S3_SUB'),
      desc: landing('PROCESS', 'S3_DESC'),
      bullets: [landing('PROCESS', 'S3_B1'), landing('PROCESS', 'S3_B2'), landing('PROCESS', 'S3_B3')],
    },
    {
      icon: 'construction',
      name: landing('PROCESS', 'S4_NAME'),
      sub: landing('PROCESS', 'S4_SUB'),
      desc: landing('PROCESS', 'S4_DESC'),
      bullets: [landing('PROCESS', 'S4_B1'), landing('PROCESS', 'S4_B2'), landing('PROCESS', 'S4_B3'), landing('PROCESS', 'S4_B4')],
    },
    {
      icon: 'task_alt',
      name: landing('PROCESS', 'S5_NAME'),
      sub: landing('PROCESS', 'S5_SUB'),
      desc: landing('PROCESS', 'S5_DESC'),
      bullets: [landing('PROCESS', 'S5_B1'), landing('PROCESS', 'S5_B2'), landing('PROCESS', 'S5_B3')],
    },
  ];

  readonly searchChips = ['CHIP_TECH', 'CHIP_PROJECT', 'CHIP_ALERT'].map(key => landing('JANUSHUB', key));

  readonly janusCards = [
    {
      icon: 'inventory',
      cls: 'amber',
      title: landing('JANUSHUB', 'INV_TITLE'),
      desc: landing('JANUSHUB', 'INV_DESC'),
      bullets: [landing('JANUSHUB', 'INV_B1'), landing('JANUSHUB', 'INV_B2')],
    },
    {
      icon: 'manage_search',
      cls: 'cyan',
      title: landing('JANUSHUB', 'MGMT_TITLE'),
      desc: landing('JANUSHUB', 'MGMT_DESC'),
      bullets: [landing('JANUSHUB', 'MGMT_B1')],
    },
    {
      icon: 'verified_user',
      cls: 'green',
      title: landing('JANUSHUB', 'DATA_TITLE'),
      desc: landing('JANUSHUB', 'DATA_DESC'),
      bullets: [landing('JANUSHUB', 'DATA_B1')],
    },
  ];

  readonly governance = [
    {
      icon: 'how_to_reg',
      cls: 'amber',
      title: landing('GOVERNANCE', 'G1_TITLE'),
      bullets: [landing('GOVERNANCE', 'G1_B1'), landing('GOVERNANCE', 'G1_B2')],
    },
    {
      icon: 'handshake',
      cls: 'cyan',
      title: landing('GOVERNANCE', 'G2_TITLE'),
      bullets: [landing('GOVERNANCE', 'G2_B1'), landing('GOVERNANCE', 'G2_B2'), landing('GOVERNANCE', 'G2_B3')],
    },
    {
      icon: 'insights',
      cls: 'green',
      title: landing('GOVERNANCE', 'G3_TITLE'),
      bullets: [landing('GOVERNANCE', 'G3_B1'), landing('GOVERNANCE', 'G3_B2'), landing('GOVERNANCE', 'G3_B3')],
    },
  ];

  readonly contacts = [
    { initials: 'RG', avatar: '', name: 'HOME.CONTACT_LIST.RAUL', email: 'rgallegoga@minsait.com' },
    { initials: 'RP', avatar: 'c2', name: 'HOME.CONTACT_LIST.RUBEN', email: 'rplante@minsait.com' },
    { initials: 'FS', avatar: 'c3', name: 'HOME.CONTACT_LIST.FERNANDO', email: 'fsgil@minsait.com' },
    { initials: 'BL', avatar: 'c4', name: 'HOME.CONTACT_LIST.BORJA', email: 'blara@eservicios.indra.es' },
  ];

  readonly activeSection = signal('nosotros');
  readonly activeStep = signal(0);
  readonly allOpen = signal(false);
  readonly progress = computed(() => `calc(${(this.activeStep() / (this.steps.length - 1)) * 100}% * 0.8)`);

  ngAfterViewInit(): void {
    const scroller = this.host.nativeElement.closest<HTMLElement>('.menu-content-scroll');
    this.revealOnScroll();
    this.trackActiveSection(scroller);
  }

  ngOnDestroy(): void {
    this.observers.forEach(observer => observer.disconnect());
  }

  selectStep(index: number): void {
    this.activeStep.set(index);
  }

  onStepKey(event: KeyboardEvent, index: number): void {
    const last = this.steps.length - 1;
    const targets: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const target = targets[event.key];
    this.selectStep(target);
    this.host.nativeElement.querySelector<HTMLElement>(`#tab-${target}`)?.focus();
  }

  onNavClick(event: Event, id: string): void {
    event.preventDefault();
    this.scrollTo(id);
  }

  scrollTo(id: string): void {
    this.host.nativeElement
      .querySelector<HTMLElement>(`#${id}`)
      ?.scrollIntoView({ behavior: this.reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  toggleAll(): void {
    const open = !this.allOpen();
    this.host.nativeElement
      .querySelectorAll<HTMLDetailsElement>('details.fold')
      .forEach(details => (details.open = open));
    this.allOpen.set(open);
  }

  private revealOnScroll(): void {
    const items = this.host.nativeElement.querySelectorAll<HTMLElement>('.reveal');
    if (this.reduceMotion) {
      items.forEach(item => item.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12 },
    );
    items.forEach(item => observer.observe(item));
    this.observers.push(observer);
  }

  private trackActiveSection(scroller: HTMLElement | null): void {
    const observer = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) this.activeSection.set(entry.target.id);
        });
      },
      { root: scroller, rootMargin: '-45% 0px -50% 0px' },
    );
    this.host.nativeElement.querySelectorAll<HTMLElement>('section[id]').forEach(section => observer.observe(section));
    this.observers.push(observer);
  }
}
