/// <reference lib="webworker" />

import { analyzeBootImage, BootAnalysisError, MAX_BOOT_IMAGE_SIZE } from '../lib/boot/analyzer';

self.onmessage = async (event: MessageEvent<{ file: File }>) => {
  try {
    const { file } = event.data;
    if (file.size > MAX_BOOT_IMAGE_SIZE) throw new BootAnalysisError('O arquivo excede o limite de 128 MiB.');
    self.postMessage({ type: 'progress', progress: { stage: 'reading', label: 'Lendo arquivo sem enviar dados', percent: 5 } });
    const buffer = await file.arrayBuffer();
    const report = await analyzeBootImage(buffer, file.name, (progress) => {
      self.postMessage({ type: 'progress', progress });
    });
    self.postMessage({ type: 'result', report });
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : 'Não foi possível analisar a imagem.',
    });
  }
};

export {};
