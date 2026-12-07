import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog } from '@angular/material/dialog';
import { openImageLightbox } from '../image-lightbox/image-lightbox';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Subscription } from 'rxjs';
import { BuscadorComponent } from '../buscador/buscador';
import { ProceduresService, Procedure, ProcedureStep } from '../procedure.service';
import { AuthService } from '../auth.service';
import { LocalStorageService } from '../local-storage.service';
import { AgentRefreshService } from '../agent-refresh.service';
import { buildProcedurePdf } from './procedure-pdf';

@Component({
  selector: 'app-procedimientos',
  templateUrl: './procedimientos.html',
  styleUrls: ['./procedimientos.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, TranslateModule, BuscadorComponent]
})
export class ProcedimientosComponent implements OnInit, OnDestroy {
  title = 'Procedimientos';
  activeTab: string = 'listar'; // Control de pestanyes

  // Dades i filtrat
  procedures: Procedure[] = [];
  procedimientosFiltrados: Procedure[] = [];
  paginaActualProcedimientos = 1;
  readonly procedimientosPorPagina = 10;

  // Formulari Crear/Editar
  modoForm: 'crear' | 'editar' = 'crear';
  procForm: Procedure = this.initEmptyProcedure();
  primerResponsable = '';

  // Modals i Estats de Vista
  mostrarPopupDelete = false;
  procAEliminar: Procedure | null = null;
  
  // Multi-tab: lista de pestañas abiertas
  openProcTabs: { proc: Procedure; stepIndex: number; slideDir: 'left' | 'right' }[] = [];
  activeDetailId: string | null = null;

  get procDetall(): Procedure | null {
    if (!this.activeDetailId) return null;
    return this.openProcTabs.find(t => t.proc.id === this.activeDetailId)?.proc || null;
  }
  get showDetailTab(): boolean { return this.openProcTabs.length > 0; }
  get detailViewActive(): boolean { return this.activeDetailId !== null; }
  get currentStepIndex(): number {
    return this.openProcTabs.find(t => t.proc.id === this.activeDetailId)?.stepIndex ?? 0;
  }
  get slideDirection(): 'left' | 'right' {
    return this.openProcTabs.find(t => t.proc.id === this.activeDetailId)?.slideDir ?? 'right';
  }

  // Feedback (Toast)
  toastMsg = '';
  toastOk = true;
  private _toastTimer: any = null;

  // Keys per LocalStorage
  private readonly STORAGE_KEY_FORM = 'procedimientos_form_state';
  private readonly STORAGE_KEY_LAST_OPEN = 'procedimientos_last_open_id'; // Último tab abierto
  private agentRefreshSub!: Subscription;

  constructor(
    private proceduresService: ProceduresService,
    private authService: AuthService,
    private storage: LocalStorageService,
    private agentRefresh: AgentRefreshService,
    private dialog: MatDialog,
    private translate: TranslateService
  ) {}

  ngOnInit(): void {
    this.cargarProcedimientos();
    this.restoreFromLocalStorage();
    this.agentRefreshSub = this.agentRefresh.refresh$.subscribe(entity => {
      if (entity === 'procedimiento' || entity === 'all') this.cargarProcedimientos();
    });
  }

  ngOnDestroy(): void {
    this.agentRefreshSub?.unsubscribe();
  }

  // ===== CARREGA I DADES =====

  cargarProcedimientos(): void {
    this.proceduresService.getAll().subscribe({
      next: (data) => {
        this.procedures = this.sortByDate(data);
        this.procedimientosFiltrados = [...this.procedures];
        this.restoreLastOpenTab();
      },
      error: (err) => console.error('Error carregant procediments', err)
    });
  }

  private restoreLastOpenTab(): void {
    const lastId = this.storage.get(this.STORAGE_KEY_LAST_OPEN) as string | null;
    if (!lastId || !this.procedures.length) return;
    const proc = this.procedures.find(p => p.id === lastId);
    if (!proc) return;
    const existing = this.openProcTabs.find(t => t.proc.id === lastId);
    if (!existing) {
      this.openProcTabs.push({ proc, stepIndex: 0, slideDir: 'right' });
    }
    this.activeDetailId = lastId;
  }

  private sortByDate(data: Procedure[]): Procedure[] {
    return data.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    });
  }

  initEmptyProcedure(): Procedure {
    return {
      titulo: '',
      descripcion: '',
      departamento: '',
      entorno: 'minsait',
      tags: [],
      steps: [],
      visible: true,
      deleted: false
    };
  }

  // ===== GESTIÓ FORMULARI (AUTOSAVE) =====

  private restoreFromLocalStorage(): void {
    const saved = this.storage.getObject<any>(this.STORAGE_KEY_FORM);
    if (saved) {
      this.procForm = saved.procForm;
      this.primerResponsable = saved.primerResponsable;
      this.modoForm = saved.modoForm;
      this.activeTab = 'crear';
    }
  }

  saveFormToLocalStorage(): void {
    this.storage.setObject(this.STORAGE_KEY_FORM, {
      procForm: this.procForm,
      primerResponsable: this.primerResponsable,
      modoForm: this.modoForm
    });
  }

  private clearFormLocalStorage(): void {
    this.storage.remove(this.STORAGE_KEY_FORM);
  }

  // ===== ACCIONS PRINCIPALS =====

  obrirPopupCrear(): void {
    this.modoForm = 'crear';
    this.procForm = this.initEmptyProcedure();
    this.primerResponsable = '';
    this.activeTab = 'crear';
    this.saveFormToLocalStorage();
  }

  obrirPopupEditar(proc: Procedure): void {
    this.modoForm = 'editar';
    this.procForm = JSON.parse(JSON.stringify(proc)); // Deep copy
    this.primerResponsable = this.procForm.steps?.[0]?.responsable || '';
    this.activeTab = 'crear';
    this.saveFormToLocalStorage();
  }

  tancarPopup(): void {
    this.activeTab = 'listar';
    this.clearFormLocalStorage();
  }

  guardarProcedimiento(): void {
    if (!this.procForm.titulo) {
      this.showToast('⚠️ El títol és obligatori', false);
      return;
    }

    if (this.modoForm === 'crear') {
      const user = this.authService.currentUserValue;
      if (user) {
        this.procForm.createdByUsername = user.username;
        this.procForm.createdByEmail = user.email || '';
      }
    }

    const obs = this.modoForm === 'editar' && this.procForm.id
      ? this.proceduresService.update(this.procForm.id, this.procForm)
      : this.proceduresService.create(this.procForm);

    obs.subscribe({
      next: (saved) => {
        this.showToast(this.modoForm === 'editar' ? '✅ Actualitzat' : '✅ Creat');

        this.proceduresService.getAll().subscribe({
          next: (data) => {
            this.procedures = data;

            if (this.modoForm === 'crear') {
              // Ordenar per data de creació descendent i posar el nou al principi
              this.procedures.sort((a, b) => {
                const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                return dateB - dateA;
              });
            }

            this.procedimientosFiltrados = [...this.procedures];
            this.paginaActualProcedimientos = 1; // ← torna a la 1a pàgina
            this.tancarPopup();
          },
          error: () => {
            this.procedimientosFiltrados = [...this.procedures];
            this.tancarPopup();
          }
        });
      },
      error: () => this.showToast('❌ Error al guardar', false)
    });
  }

  // ===== GESTIÓ DE STEPS =====

  afegirStep(): void {
    const nouStep: ProcedureStep = {
      id: `step-${Date.now()}`,
      titulo: '',
      descripcion: '',
      responsable: this.primerResponsable || '',
      metodo: '',
      orden: (this.procForm.steps?.length || 0) + 1,
      tags: [],
      entorno: (this.procForm.entorno as any) || 'minsait',
      imageUrl: ''
    };
    this.procForm.steps = [...(this.procForm.steps || []), nouStep];
    this.saveFormToLocalStorage();
  }

  eliminarStep(idx: number): void {
    this.procForm.steps?.splice(idx, 1);
    this.saveFormToLocalStorage();
  }

  // ===== GESTIÓ DE TAGS (CORRECCIÓ) =====

  onProcTagsChange(value: string): void {
    this.procForm.tags = value.split(',').map(t => t.trim()).filter(t => t !== '');
    this.saveFormToLocalStorage();
  }

  onStepTagsChange(value: string, index: number): void {
    if (this.procForm.steps) {
      this.procForm.steps[index].tags = value.split(',').map(t => t.trim()).filter(t => t !== '');
      this.saveFormToLocalStorage();
    }
  }

  // ===== IMATGES =====

  onStepImageSelected(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        if (this.procForm.steps) {
          this.procForm.steps[index].imageUrl = reader.result as string;
          this.saveFormToLocalStorage();
        }
      };
      reader.readAsDataURL(input.files[0]);
    }
  }

  onClickFileIcon(fileInput: HTMLInputElement): void { fileInput.click(); }

  openImagePopup(url: string): void {
    openImageLightbox(this.dialog, { src: url, alt: 'Imatge step gran', closeTitle: 'Tancar' });
  }

  async exportarPdf(proc: Procedure): Promise<void> {
    try {
      const blob = await buildProcedurePdf(proc, {
        t: (key, params) => this.translate.instant(key, params),
        locale: this.translate.currentLang || 'es',
        formatEnvironment: entorno => this.getNombreEntorno(entorno)
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = (proc.titulo ?? '').trim().replace(/[^a-z0-9\-_.]/gi, '_') + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (err) {
      console.error('Error generando el PDF del procedimiento', err);
      this.showToast(this.translate.instant('PROCEDURES_PDF.ERROR'), false);
    }
  }

  // ===== CARRUSEL / VISTA DETALL =====

  openProcDetail(proc: Procedure): void {
    const existing = this.openProcTabs.find(t => t.proc.id === proc.id);
    if (!existing) {
      this.openProcTabs.push({ proc, stepIndex: 0, slideDir: 'right' });
    }
    this.activeDetailId = proc.id!;
    this.storage.set(this.STORAGE_KEY_LAST_OPEN, proc.id!);
  }

  closeProcDetail(id?: string): void {
    const closeId = id ?? this.activeDetailId;
    if (!closeId) return;
    this.openProcTabs = this.openProcTabs.filter(t => t.proc.id !== closeId);
    if (this.activeDetailId === closeId) {
      this.activeDetailId = this.openProcTabs.length > 0 ? this.openProcTabs[this.openProcTabs.length - 1].proc.id! : null;
    }
    if (this.openProcTabs.length === 0) {
      this.storage.remove(this.STORAGE_KEY_LAST_OPEN);
    } else {
      this.storage.set(this.STORAGE_KEY_LAST_OPEN, this.openProcTabs[this.openProcTabs.length - 1].proc.id!);
    }
  }

  nextStep(): void {
    const tab = this.openProcTabs.find(t => t.proc.id === this.activeDetailId);
    if (tab && tab.proc.steps && tab.stepIndex < tab.proc.steps.length - 1) {
      tab.slideDir = 'right';
      tab.stepIndex++;
    }
  }

  prevStep(): void {
    const tab = this.openProcTabs.find(t => t.proc.id === this.activeDetailId);
    if (tab && tab.stepIndex > 0) {
      tab.slideDir = 'left';
      tab.stepIndex--;
    }
  }

  goToStep(index: number): void {
    const tab = this.openProcTabs.find(t => t.proc.id === this.activeDetailId);
    if (tab) {
      tab.slideDir = index > tab.stepIndex ? 'right' : 'left';
      tab.stepIndex = index;
    }
  }

  // ===== FILTRAT I PAGINACIÓ =====

  filtrar(valor: string): void {
    const v = valor.toLowerCase();
    this.procedimientosFiltrados = this.procedures.filter(p =>
      (p.titulo?.toLowerCase() || '').includes(v) ||
      (p.descripcion?.toLowerCase() || '').includes(v)
    );
    this.paginaActualProcedimientos = 1;
  }
  get procedimientosPaginados(): Procedure[] {
    const inicio = (this.paginaActualProcedimientos - 1) * this.procedimientosPorPagina;
    return this.procedimientosFiltrados.slice(inicio, inicio + this.procedimientosPorPagina);
  }

  get totalPaginasProcedimientos(): number {
    return Math.ceil(this.procedimientosFiltrados.length / this.procedimientosPorPagina);
  }

  get paginasArrayProcedimientos(): number[] {
    return Array.from({ length: this.totalPaginasProcedimientos }, (_, i) => i + 1);
  }

  cambiarPaginaProcedimientos(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginasProcedimientos) {
      this.paginaActualProcedimientos = pagina;
    }
  }

  // ===== HELPERS VISTA =====

  getColorEntorno(entorno: string): string {
    const key = (entorno || '').toLowerCase();
    if (key.includes('minsait')) return '#1E88E5';
    if (key.includes('preprod')) return '#FBC02D';
    if (key.includes('produc')) return '#E53935';
    return '#757575';
  }

  getNombreEntorno(entorno: string): string {
    if (entorno === 'minsait') return 'Minsait';
    if (entorno === 'preproduccion') return 'Preproducció';
    if (entorno === 'produccion') return 'Producció';
    return entorno;
  }

  getNumeroDepartamento(entorno: string): number {
    if (entorno === 'minsait') return 1;
    if (entorno === 'preproduccion') return 2;
    if (entorno === 'produccion') return 3;
    return 0;
  }

  showToast(msg: string, ok = true): void {
    this.toastMsg = msg;
    this.toastOk = ok;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => (this.toastMsg = ''), 3000);
  }

  // Handlers canvi inputs simples per autosave
  onTituloChange(v: string) { this.procForm.titulo = v; this.saveFormToLocalStorage(); }
  onDescripcionChange(v: string) { this.procForm.descripcion = v; this.saveFormToLocalStorage(); }
  onPrimerResponsableChange(v: string) { this.primerResponsable = v; this.saveFormToLocalStorage(); }
  onStepTituloChange(v: string, i: number) { if(this.procForm.steps) this.procForm.steps[i].titulo = v; this.saveFormToLocalStorage(); }
  onStepResponsableChange(v: string, i: number) { if(this.procForm.steps) this.procForm.steps[i].responsable = v; this.saveFormToLocalStorage(); }
  onStepDescripcionChange(v: string, i: number) { if(this.procForm.steps) this.procForm.steps[i].descripcion = v; this.saveFormToLocalStorage(); }

  confirmarEliminar(proc: Procedure): void {
    this.procAEliminar = proc;
    this.mostrarPopupDelete = true;
  }

  cancelarEliminar(): void {
    this.mostrarPopupDelete = false;
    this.procAEliminar = null;
  }

  eliminarProcedimiento(): void {
    if (this.procAEliminar?.id) {
      this.proceduresService.delete(this.procAEliminar.id).subscribe(() => {
        this.cargarProcedimientos();
        this.cancelarEliminar();
        this.showToast('Eliminat correctament');
      });
    }
  }
}