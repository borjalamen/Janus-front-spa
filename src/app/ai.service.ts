import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AiService {
  private readonly baseUrl = `${environment.baseUrl}ai`;

  constructor(private readonly http: HttpClient) {}

  /**
   * Envía la pregunta del usuario al backend.
   * El system prompt con toda la documentación de JanusHub
   * se inyecta en el backend (OpenAiService; proveedor configurable: Groq, modelo local o remoto).
   * requestId identifica la petición para poder cancelarla con cancel().
   */
  query(text: string, username?: string, role?: string, requestId?: string): Observable<{ answer: string, actionResult?: string }> {
    // X-No-Spinner evita que el interceptor bloquee la UI con el overlay de carga
    const headers = new HttpHeaders({ 'X-No-Spinner': 'true' });
    return this.http.post<{ answer: string, actionResult?: string }>(`${this.baseUrl}/query`,
      { question: text, username: username ?? '', role: role ?? '', requestId },
      { headers });
  }

  /** Pide al backend que detenga la petición identificada por requestId. */
  cancel(requestId: string): Observable<{ cancelled: boolean }> {
    const headers = new HttpHeaders({ 'X-No-Spinner': 'true' });
    return this.http.post<{ cancelled: boolean }>(`${this.baseUrl}/cancel`, { requestId }, { headers });
  }
}
