import React from 'react';
import { AudioTranscriber } from './AudioTranscriber';
import { Fichamento } from '../types';

interface AudioTranscriptionTabProps {
  onSave: (fichamento: Fichamento) => void;
}

export function AudioTranscriptionTab({ onSave }: AudioTranscriptionTabProps) {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Transcrição de Áudio</h2>
      <AudioTranscriber onSave={onSave} />
    </div>
  );
}
