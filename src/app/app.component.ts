import { Component, OnDestroy, OnInit, HostListener, ViewChild } from '@angular/core';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { CommonModule } from '@angular/common';
import { MatDialog } from '@angular/material/dialog';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { NavigationStart, Router, RouterLink, RouterLinkWithHref, RouterOutlet } from '@angular/router';
import { MatListModule } from '@angular/material/list';

import { HttpClient } from '@angular/common/http';
import { TranslateService, TranslateModule } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { FormsModule } from '@angular/forms';

import { LoginDialogComponent } from './login-dialog/login-dialog';
import { AuthService } from './auth.service';
import { LoggerService } from './logger.service';
import { LocalStorageService } from './local-storage.service';
import { AiService } from './ai.service';
import { AgentRefreshService } from './agent-refresh.service';
import { SpinnerComponent } from './spinner.component';
import { SpinnerService } from './spinner.service';
import { MENU_GROUPS } from './menu.groups';
import { environment } from '../environments/environment';
import { ApiService } from './api.service';
import { AvatarService } from './avatar.service';
import { NotificationService, AppNotification } from './notification.service';

type Rol = 'invitado' | 'consultor' | 'devops' | 'admin' | 'manager' | 'team';
type AiMessage = { from: 'user' | 'ai' | 'action' | 'notice', text: string, at: Date, durationMs?: number };

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatExpansionModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatSelectModule,
    TranslateModule,
    MatSidenavModule,
    MatListModule,
    RouterOutlet,
    RouterLink,
    RouterLinkWithHref,
    SpinnerComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnDestroy, OnInit {
  @ViewChild('sidenav') sidenav!: MatSidenav;

  isMobile = false;
  sidenavOpen = true;

  clipOpen = false;
  username: string = '';
  rol: Rol = 'invitado';
  showUserMenu = false;
  userMenuOpen = false;
  appVersion?: string;

  avatarPreview: string | null = null;

  quotes: { quote: string; author: string }[] = [];
  currentQuote: { quote: string; author: string } | null = null;
  quoteVisible = false;
  private quoteIndex = 0;
  private quoteTimer?: ReturnType<typeof setTimeout>;

  private authSubscription?: Subscription;
  private versionSubscription?: Subscription;
  private avatarSub?: Subscription;
  private notifSub?: Subscription;
  private routerSub?: Subscription;

  // ── Notificaciones push ──
  notifPanelOpen = false;
  notifications: AppNotification[] = [];
  notifUnreadCount = 0;

  public menuGroups = MENU_GROUPS;
  public expandedGroups: { [id: string]: boolean } = {};

  aiMessages: AiMessage[] = [];
  userInput = '';
  aiLoading = false;
  private aiSubscription: Subscription | null = null;
  private aiRequestId: string | null = null;
  private aiRequestStartedAt = 0;
  aiMuted = false;
  private greeted = false;
  attachedFile: { name: string, content: string } | null = null;
  attachError: string | null = null;

  // ── Redimensionado del popup ──
  popupWidth = 610;
  popupHeight = 530;
  private isResizing = false;
  private resizeStartX = 0;
  private resizeStartY = 0;
  private resizeStartW = 0;
  private resizeStartH = 0;

  onResizeStart(e: MouseEvent): void {
    e.preventDefault();
    this.isResizing = true;
    this.resizeStartX = e.clientX;
    this.resizeStartY = e.clientY;
    this.resizeStartW = this.popupWidth;
    this.resizeStartH = this.popupHeight;
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(e: MouseEvent): void {
    if (!this.isResizing) return;
    // El popup está anclado abajo-derecha: mover el handle a la izquierda/arriba agranda el popup
    const dx = e.clientX - this.resizeStartX;
    const dy = e.clientY - this.resizeStartY;
    this.popupWidth  = Math.max(300, Math.min(window.innerWidth  - 150, this.resizeStartW - dx));
    this.popupHeight = Math.max(320, Math.min(window.innerHeight -  40, this.resizeStartH - dy));
  }

  @HostListener('document:mouseup')
  onMouseUp(): void {
    this.isResizing = false;
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    const mobile = window.innerWidth < 1100;
    if (mobile !== this.isMobile) {
      this.isMobile = mobile;
      this.sidenavOpen = !mobile;
    }
  }

  toggleSidenav(): void {
    this.sidenavOpen = !this.sidenavOpen;
  }

  closeSidenavIfMobile(): void {
    if (this.isMobile) { this.sidenavOpen = false; }
  }

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private http: HttpClient,
    private ai: AiService,
    public translate: TranslateService,
    private authService: AuthService,
    private storage: LocalStorageService,
    private logger: LoggerService,
    private apiService: ApiService,
    private avatarService: AvatarService,
    public notificationService: NotificationService,
    private agentRefresh: AgentRefreshService
  ) {
    this.translate.addLangs(['es', 'ca', 'en']);
    const saved = this.storage.get('lang');
    const browserLang = this.translate.getBrowserLang();
    const defaultLang = (saved ?? browserLang ?? 'es').toString();
    this.translate.setDefaultLang('es');
    const matched = defaultLang.match(/en|es|ca/);
    const initial = (matched && matched[0]) ? matched[0] : 'es';
    this.translate.use(initial);
    this.aiMuted = this.storage.get('aiMuted') === 'true';

    // Cada cop que canvia l’usuari (login / logout)
    this.authSubscription = this.authService.currentUser$.subscribe(user => {
      if (user) {        // Reintentar versión si el arranque inicial falló (sin token)
        if (!this.appVersion || this.appVersion === 'error obteniendo versión') {
          this.loadVersion();
        }
        // conectar WS de notificaciones al hacer login (con username para filtro por rol)
        this.notificationService.connect(user.username);
        this.username = user.username;
        this.rol = user.rol as Rol;

        // 1) intentar carregar avatar des de localStorage.user
        try {
          const savedUser = this.storage.get('user');
          if (savedUser) {
            const u = JSON.parse(savedUser);
            if (u?.avatarPath && u?.username) {
              this.loadUserAvatar(u.username);
              return;
            }
          }
        } catch (e) {
          console.error('Error parsejant user per carregar avatar a currentUser$', e);
        }

        // 2) fallback: avatar ja guardat (blob URL)
        const savedAvatar = this.storage.get('userAvatar');
        if (savedAvatar && savedAvatar.startsWith('blob:')) {
          this.avatarPreview = savedAvatar;
          this.avatarService.setAvatar(savedAvatar);
        } else {
          this.avatarPreview = null;
          this.avatarService.setAvatar(null);
        }

      } else {
        // Logout — desconectar WS y limpiar notificaciones
        this.notificationService.disconnect();
        this.notificationService.clearAll();
        this.username = '';
        this.rol = 'invitado';
        this.avatarPreview = null;
        this.avatarService.setAvatar(null);
        try { this.storage.remove('userAvatar'); } catch {}
        try { localStorage.removeItem('userAvatar'); } catch {}
      }
    });

    this.loadVersion();
  }

  ngOnInit(): void {
    this.isMobile = window.innerWidth < 1100;
    this.sidenavOpen = !this.isMobile;

    this.versionSubscription = this.apiService.version$.subscribe(v => {
      if (v) this.appVersion = v;
    });

    // El desplegable del usuario se cierra en cualquier navegación (menú lateral, botón atrás, etc.)
    this.routerSub = this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) this.userMenuOpen = false;
    });

    // Suscripción a notificaciones push
    this.notifSub = this.notificationService.notifications$.subscribe(notifs => {
      this.notifications = notifs;
      this.notifUnreadCount = notifs.filter(n => !n.read).length;
    });

    // Si ya hay sesión activa al arrancar, conectar WS con el username guardado
    const existingUser = this.authService.currentUserValue;
    if (existingUser) {
      this.notificationService.connect(existingUser.username);
    }

    try {
      const raw = this.storage.get('menu.expanded');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') this.expandedGroups = parsed;
      }
    } catch (e) { }

    for (const g of this.menuGroups) {
      if (this.expandedGroups[g.id] === undefined) this.expandedGroups[g.id] = false;
    }

    // Canvis en viu d’avatar des del servei (perfil)
    this.avatarSub = this.avatarService.avatar$.subscribe(url => {
      this.avatarPreview = url;
    });
    // Frases célebres
    this.http.get<{ quote: string; author: string }[]>('assets/quotes.json').subscribe(data => {
      this.quotes = data.sort(() => Math.random() - 0.5);
      if (this.quotes.length > 0) {
        this.currentQuote = this.quotes[0];
        this.quoteVisible = true;
        this.scheduleNextQuote();
      }
    });
  }

  private scheduleNextQuote(): void {
    this.quoteTimer = setTimeout(() => {
      this.quoteVisible = false;
      setTimeout(() => {
        let nextIndex: number;
        do {
          nextIndex = Math.floor(Math.random() * this.quotes.length);
        } while (nextIndex === this.quoteIndex && this.quotes.length > 1);
        this.quoteIndex = nextIndex;
        this.currentQuote = this.quotes[this.quoteIndex];
        this.quoteVisible = true;
        this.scheduleNextQuote();
      }, 900);
    }, 10000);
  }

  ngOnDestroy() {
    this.authSubscription?.unsubscribe();
    this.versionSubscription?.unsubscribe();
    this.avatarSub?.unsubscribe();
    this.notifSub?.unsubscribe();
    this.routerSub?.unsubscribe();
    this.notificationService.disconnect();
    if (this.quoteTimer) clearTimeout(this.quoteTimer);
  }

  isGroupOpen(id: string): boolean {
    return !!this.expandedGroups[id];
  }

  toggleGroup(id: string): void {
    const wasOpen = this.expandedGroups[id];
    for (const key in this.expandedGroups) {
      this.expandedGroups[key] = false;
    }
    if (!wasOpen) {
      this.expandedGroups[id] = true;
    }
    try { this.storage.setObject('menu.expanded', this.expandedGroups); } catch (e) { }
  }

  setGroupOpen(id: string, open: boolean) {
    this.expandedGroups[id] = open;
    try { this.storage.setObject('menu.expanded', this.expandedGroups); } catch (e) { }
  }

  getVisibleItems(group: any) {
    return group.items.filter((it: any) => {
      if (it.requiresCheck) return this.canShow(it.id);
      return true;
    });
  }

  getVisibleCount(group: any): number {
    return this.getVisibleItems(group).length;
  }

  hasVisibleItems(group: any): boolean {
    return this.getVisibleCount(group) > 0;
  }

  isRouteActive(route: string): boolean {
    return this.router.url === route;
  }

  translateLanguage(lang: string) {
    if (!lang) return;
    this.translate.use(lang).subscribe({
      next: () => {
        this.storage.set('lang', lang);
      },
      error: (err) => {
        console.error('❌ Error al cambiar idioma:', err);
      }
    });
  }

  toggleClip(): void {
    this.clipOpen = !this.clipOpen;
    if (this.clipOpen) {
      setTimeout(() => this.showGreeting(), 50);
    }
  }

  sendToAi() {
    const text = this.userInput?.trim();
    if ((!text && !this.attachedFile) || this.aiLoading) return;

    let question = text || 'Analiza este fichero: describe qué hace, cómo está estructurado y si ves algo que mejorar.';
    let displayText = text || '(sin mensaje)';

    if (this.attachedFile) {
      const fileBlock = `\n\n[FICHERO ADJUNTO: ${this.attachedFile.name}]\n\`\`\`\n${this.attachedFile.content}\n\`\`\``;
      question += fileBlock;
      displayText += ` 📎 ${this.attachedFile.name}`;
      this.attachedFile = null;
    }

    this.addAiMessage({ from: 'user', text: displayText });
    this.userInput = '';
    this.aiLoading = true;
    setTimeout(() => this.scrollMessagesToBottom(), 10);

    const requestId = this.newAiRequestId();
    this.aiRequestId = requestId;
    this.aiRequestStartedAt = performance.now();
    this.aiSubscription = this.ai.query(question, this.username, this.rol, requestId).subscribe({
      next: res => {
        const durationMs = this.elapsedSinceRequest();
        this.endAiRequest();
        const answer = res?.answer ?? 'No hay respuesta';
        this.addAiMessage({ from: 'ai', text: answer, durationMs });
        if (res?.actionResult) {
          const actionResult: string = res.actionResult;
          // Estimación: rellenar formulario (disponible para todos los roles)
          if (actionResult.startsWith('FILL_ESTIMACION_DATA:')) {
            try {
              const fillData = JSON.parse(actionResult.slice('FILL_ESTIMACION_DATA:'.length));
              this.agentRefresh.fillEstimacion(fillData);
              const tasksCount = fillData.tasks?.length ?? 0;
              const weeksCount = fillData.weeks?.length ?? 0;
              this.addAiMessage({ from: 'action', text: `✅ Estimación generada: **${fillData.estimationName || 'sin nombre'}** con ${tasksCount} tarea${tasksCount !== 1 ? 's' : ''} y ${weeksCount} semana${weeksCount !== 1 ? 's' : ''}. Cerrando chat para que puedas editarla.` });
              setTimeout(() => { this.clipOpen = false; }, 1800);
            } catch (_) {
              this.addAiMessage({ from: 'action', text: '⚠️ Error aplicando la estimación generada.' });
            }
          } else {
            this.addAiMessage({ from: 'action', text: actionResult });
            // Determinar qué entidad fue modificada para refrescar solo el componente activo
            let entity: import('./agent-refresh.service').AgentEntity = 'all';
            if (/herramienta/i.test(actionResult))           entity = 'herramienta';
            else if (/proyecto/i.test(actionResult))         entity = 'proyecto';
            else if (/procedimiento/i.test(actionResult))    entity = 'procedimiento';
            else if (/infraestructura/i.test(actionResult))  entity = 'infra';
            else if (/formaci[oó]n/i.test(actionResult))     entity = 'formacion';
            this.agentRefresh.notify(entity);
          }
        }
        setTimeout(() => this.scrollMessagesToBottom(), 10);
        this.speak(answer);
      },
      error: err => {
        const durationMs = this.elapsedSinceRequest();
        this.endAiRequest();
        const msg = this.translate.instant('CLIP.ERROR_QUERY');
        this.addAiMessage({ from: 'ai', text: msg, durationMs });
        console.error(err);
      }
    });
  }

  /** Cancela la petición en curso: deja de esperar la respuesta y pide al backend que detenga la generación. */
  cancelAiRequest() {
    const requestId = this.aiRequestId;
    if (!requestId) return;
    const durationMs = this.elapsedSinceRequest();
    this.aiSubscription?.unsubscribe();
    this.endAiRequest();
    this.addAiMessage({ from: 'notice', text: this.translate.instant('CLIP.CANCELLED'), durationMs });
    setTimeout(() => this.scrollMessagesToBottom(), 10);
    this.ai.cancel(requestId).subscribe({ error: err => console.error(err) });
  }

  private endAiRequest() {
    this.aiLoading = false;
    this.aiSubscription = null;
    this.aiRequestId = null;
  }

  /** randomUUID solo existe en contextos seguros (https o localhost); en http se usa un identificador simple. */
  private newAiRequestId(): string {
    return typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }

  private addAiMessage(message: Omit<AiMessage, 'at'>) {
    this.aiMessages.push({ ...message, at: new Date() });
  }

  private elapsedSinceRequest(): number {
    return Math.round(performance.now() - this.aiRequestStartedAt);
  }

  formatElapsed(ms: number): string {
    if (ms < 1000) return `${ms} ms`;
    if (ms < 60000) {
      const seconds = (ms / 1000).toLocaleString(this.translate.currentLang || 'es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      return `${seconds} s`;
    }
    return `${Math.floor(ms / 60000)} min ${Math.floor((ms % 60000) / 1000)} s`;
  }

  onEnter(ev: Event) {
    const ke = ev as KeyboardEvent;
    if (ke.shiftKey) return;
    ke.preventDefault();
    this.sendToAi();
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;
    const file = input.files[0];
    const ALLOWED_EXTENSIONS = new Set([
      'txt','md','log','js','mjs','ts','java','py','cs','go','rs','cpp','c','h',
      'php','rb','json','yaml','yml','xml','toml','ini','env','properties','csv',
      'sql','html','css','scss','sh','bat','ps1'
    ]);
    const ext = (file.name.split('.').pop() ?? '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      this.attachError = `Formato no permitido: .${ext || '?'}. Solo se admiten ficheros de texto (txt, json, yaml, java, ts, py…)`;
      input.value = '';
      return;
    }
    const MAX_BYTES = 120 * 1024; // 120 KB
    if (file.size > MAX_BYTES) {
      this.attachError = `El fichero "${file.name}" pesa ${(file.size / 1024).toFixed(0)} KB. El límite es 120 KB — adjunta un fragmento más pequeño.`;
      input.value = '';
      return;
    }
    this.attachError = null;
    const reader = new FileReader();
    reader.onload = (e) => {
      let content = (e.target?.result as string) ?? '';
      const MAX_CHARS = 4000;
      if (content.length > MAX_CHARS) {
        content = content.substring(0, MAX_CHARS);
        this.attachError = `"${file.name}" es extenso — se enviarán los primeros 4.000 caracteres para no saturar el modelo.`;
      }
      this.attachedFile = { name: file.name, content };
    };
    reader.readAsText(file, 'utf-8');
    input.value = '';
  }

  removeAttachedFile() {
    this.attachedFile = null;
    this.attachError = null;
  }

  downloadMessage(text: string) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ianushub-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  private showGreeting() {
    if (this.greeted) return;
    const hello = this.translate.instant('CLIP.HELLO');
    this.addAiMessage({ from: 'ai', text: hello });
    this.greeted = true;
    setTimeout(() => this.scrollMessagesToBottom(), 20);
  }

  private scrollMessagesToBottom() {
    try {
      const container = document.querySelector('.messages');
      if (container) (container as HTMLElement).scrollTop = container.scrollHeight;
    } catch (e) { }
  }

  toggleMute() {
    this.aiMuted = !this.aiMuted;
    this.storage.set('aiMuted', String(this.aiMuted));
    if (this.aiMuted) {
      try { (window as any).speechSynthesis?.cancel(); } catch (_) {}
    }
  }

  speak(text: string) {
    if (this.aiMuted) return;
    try {
      const synth = (window as any).speechSynthesis;
      if (!synth) return;
      const ut = new SpeechSynthesisUtterance(text);
      ut.lang = this.translate.currentLang || 'es-ES';
      synth.cancel();
      synth.speak(ut);
    } catch (e) {
      this.logger.warn('TTS no disponible', e);
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;

    // Cerrar panel de notificaciones si se hace clic fuera
    if (this.notifPanelOpen) {
      const bellContainer = document.querySelector('.notif-bell-container');
      if (bellContainer && !bellContainer.contains(target)) {
        this.notifPanelOpen = false;
      }
    }

    // Cerrar el desplegable del usuario si se hace clic fuera
    if (this.userMenuOpen) {
      const userContainer = document.querySelector('.user-dropdown-container');
      if (userContainer && !userContainer.contains(target)) {
        this.userMenuOpen = false;
      }
    }

    const clip = document.querySelector('.clip-helper');
    const popup = document.querySelector('.clip-popup');
    if (!clip || !popup) return;
    if (clip.contains(target) || popup.contains(target)) {
      return;
    }
    this.clipOpen = false;
  }

  speakLast() {
    const last = this.aiMessages.length ? this.aiMessages[this.aiMessages.length - 1].text : null;
    const content = last ?? this.translate.instant('CLIP.HELLO');
    this.speak(content);
  }

  onAvatarLoadError() {
    // Si la imagen de avatar falla al cargar, mostrar el icono por defecto
    this.avatarPreview = null;
  }

  loadVersion() {
    this.http.get<any>(`${environment.baseUrl}config/all`).subscribe({
      next: (data) => {
        this.appVersion = data[0]?.version || 'sin versión';
        this.apiService.setVersion(this.appVersion ?? '');
      },
      error: (err) => {
        console.error('ERROR VERSION:', err);
        this.appVersion = 'error obteniendo versión';
      }
    });
  }

  openLoginDialog(): void {
    const dialogRef = this.dialog.open(LoginDialogComponent, {
      width: '400px',
      disableClose: false
    });

    dialogRef.afterClosed().subscribe(result => {
      if (!result?.success) {
        this.authService.logout();
      }
    });
  }

  toggleUserMenu() {
    this.showUserMenu = !this.showUserMenu;
    this.userMenuOpen = this.showUserMenu;
  }

  logout() {
    this.authService.logout();

    this.avatarPreview = null;
    this.avatarService.setAvatar(null);
    try { this.storage.remove('userAvatar'); } catch {}
    try { localStorage.removeItem('userAvatar'); } catch {}

    this.showUserMenu = false;
    this.userMenuOpen = false;
    this.router.navigate(['/home']);
  }

  canShow(menuItem: string): boolean {
    switch (menuItem) {
      case 'bienvenida': return true;
      case 'dashboard': return this.rol !== 'invitado';
      case 'proyectos':
        return ['consultor', 'devops', 'admin', 'manager', 'team'].includes(this.rol);
      case 'scrum':
        return ['devops', 'admin'].includes(this.rol);
      case 'estimacion':
        return ['devops', 'admin'].includes(this.rol);
      case 'procedimientos':
        return ['devops', 'admin'].includes(this.rol);
      case 'documentos':
        return ['devops', 'admin'].includes(this.rol);
      case 'formacion':
        return true;
      case 'planificacion':
        return ['devops', 'admin'].includes(this.rol);
      case 'multimedia':
        return ['consultor', 'devops', 'admin', 'manager', 'team'].includes(this.rol);
      case 'administracion':
        return ['admin', 'devops'].includes(this.rol);
      case 'bitacora':
        return ['devops', 'admin'].includes(this.rol);
      case 'peticion':
        return true;
      case 'unete':
        return true;
      case 'infraestructura':
        return ['devops', 'admin'].includes(this.rol);
      case 'herramientas':
        return ['devops', 'admin'].includes(this.rol);
      case 'obsolescencia':
        return ['consultor', 'devops', 'admin'].includes(this.rol);
      default:
        return false;
    }
  }

  abrirSeccionUsuario() {
    this.showUserMenu = false;
    this.userMenuOpen = false;
    this.router.navigate(['/usuario']);
  }

  // ── Notificaciones push ──────────────────────────────────────────

  toggleNotifPanel(): void {
    this.notifPanelOpen = !this.notifPanelOpen;
    if (this.notifPanelOpen) {
      this.notificationService.markAllRead();
    }
  }

  closeNotifPanel(): void {
    this.notifPanelOpen = false;
  }

  clearNotifications(): void {
    this.http.delete(`${environment.baseUrl}notifications`).subscribe({
      next: () => this.notificationService.clearAll(),
      error: () => this.notificationService.clearAll()
    });
  }

  navigateToNotif(link: string): void {
    this.notifPanelOpen = false;
    if (link) {
      this.router.navigate([link]);
    }
  }

  sendTestNotification(): void {
    this.http.get(`${environment.baseUrl}notifications/test`).subscribe({
      next: () => { /* la notificación llegará por WS */ },
      error: (err) => console.error('Error enviando test:', err)
    });
  }

  /**
   * Carga el avatar del usuario usando HttpClient para que pase por el interceptor JWT
   */
  private loadUserAvatar(username: string): void {
    this.http.get(
      `${environment.baseUrl}profile/image?username=${encodeURIComponent(username)}`,
      { responseType: 'blob' }
    ).subscribe({
      next: (blob) => {
        const objectURL = URL.createObjectURL(blob);
        this.avatarPreview = objectURL;
        this.storage.set('userAvatar', objectURL);
        this.avatarService.setAvatar(objectURL);
      },
      error: (err) => {
        // 404 es normal si el usuario aún no tiene avatar
        if (err.status === 404) {
          console.log('Usuario sin avatar (normal)');
        } else {
          console.error('Error cargando avatar:', err.status);
        }
        this.avatarPreview = null;
        this.avatarService.setAvatar(null);
      }
    });
  }
}
