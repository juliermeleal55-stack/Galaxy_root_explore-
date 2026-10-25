import type { BootAnalysisProgress, BootAnalysisReport } from './types';

type WorkerMessage =
  | { type: 'progress'; progress: BootAnalysisProgress }
  | { type: 'result'; report: BootAnalysisReport }
  | { type: 'error'; message: string };

export class BootWorkerClient {
  private worker: Worker | null = null;
  private rejectActive: ((error: Error) => void) | null = null;

  analyze(file: File, onProgress: (progress: BootAnalysisProgress) => void): Promise<BootAnalysisReport> {
    this.cancel();
    const worker = new Worker(new URL('../../workers/bootAnalysis.worker.ts', import.meta.url), { type: 'module' });
    this.worker = worker;

    return new Promise<BootAnalysisReport>((resolve, reject) => {
      this.rejectActive = reject;
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (message.type === 'progress') onProgress(message.progress);
        if (message.type === 'result') {
          this.cleanup();
          resolve(message.report);
        }
        if (message.type === 'error') {
          this.cleanup();
          reject(new Error(message.message));
        }
      };
      worker.onerror = () => {
        this.cleanup();
        reject(new Error('O worker de análise foi interrompido. Tente novamente com um boot.img válido.'));
      };
      worker.postMessage({ file });
    });
  }

  cancel(): void {
    if (this.worker) this.worker.terminate();
    if (this.rejectActive) this.rejectActive(new Error('Análise cancelada.'));
    this.cleanup();
  }

  private cleanup(): void {
    if (this.worker) this.worker.terminate();
    this.worker = null;
    this.rejectActive = null;
  }
}
