import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface ImageLightboxData {
  src: string;
  alt?: string;
  closeTitle?: string;
}

@Component({
  selector: 'app-image-lightbox',
  standalone: true,
  imports: [MatDialogModule],
  template: `
    <img class="image-lightbox-img" [src]="data.src" [alt]="data.alt || 'Imagen ampliada'" />
    <button type="button" class="image-lightbox-close" mat-dialog-close [title]="data.closeTitle || 'Cerrar'">✕</button>
  `,
  styles: [`
    :host {
      position: relative;
      display: block;
    }

    .image-lightbox-img {
      display: block;
      max-width: 90vw;
      max-height: 90vh;
      object-fit: contain;
      border-radius: 6px;
    }

    .image-lightbox-close {
      position: absolute;
      top: 8px;
      right: 8px;
      width: 30px;
      height: 30px;
      border: none;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.6);
      color: #fff;
      font-size: 16px;
      line-height: 30px;
      text-align: center;
      cursor: pointer;
    }

    .image-lightbox-close:hover {
      background: rgba(200, 0, 0, 0.7);
    }
  `],
})
export class ImageLightboxComponent {
  readonly data = inject<ImageLightboxData>(MAT_DIALOG_DATA);
}

/**
 * Abre la imagen en el overlay global de MatDialog. Un visor dentro del contenido
 * queda atrapado en el contexto de apilamiento del menú lateral y el menú lo tapa.
 */
export function openImageLightbox(dialog: MatDialog, data: ImageLightboxData): MatDialogRef<ImageLightboxComponent> {
  return dialog.open(ImageLightboxComponent, {
    data,
    panelClass: 'image-lightbox-panel',
    backdropClass: 'image-lightbox-backdrop',
    maxWidth: '100vw',
    maxHeight: '100vh',
  });
}
