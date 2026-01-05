
import React from 'react';
import { GenerationItem, GenerationStatus } from '../types';
import { ICONS } from '../constants';
import { downloadBlob } from '../utils/helpers';

interface VideoCardProps {
  item: GenerationItem;
  onRetry: () => void;
}

const StatusBadge: React.FC<{ status: GenerationStatus }> = ({ status }) => {
  const styles: Record<string, string> = {
    'idle': 'bg-slate-700 text-slate-300',
    'preparing': 'bg-blue-900 text-blue-200 animate-pulse',
    'generating-base': 'bg-purple-900 text-purple-200 animate-pulse',
    'generating-video': 'bg-indigo-900 text-indigo-200 animate-pulse',
    'polling': 'bg-cyan-900 text-cyan-200 animate-pulse',
    'success': 'bg-emerald-900 text-emerald-200',
    'failed': 'bg-rose-900 text-rose-200',
  };

  const label: Record<string, string> = {
    'idle': 'Queued',
    'preparing': 'Preparing...',
    'generating-base': 'Generating Base Frame...',
    'generating-video': 'Starting Video Gen...',
    'polling': 'Processing Video (Veo 3)...',
    'success': 'Complete',
    'failed': 'Failed',
  };

  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status]}`}>
      {label[status]}
    </span>
  );
};

export const VideoCard: React.FC<VideoCardProps> = ({ item, onRetry }) => {
  return (
    <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden shadow-lg transition-all hover:border-slate-500">
      <div className="relative aspect-video bg-black flex items-center justify-center">
        {item.videoUrl ? (
          <video 
            src={item.videoUrl} 
            controls 
            className="w-full h-full object-contain"
            poster={item.baseFrameUrl ? `data:image/png;base64,${item.baseFrameUrl}` : undefined}
          />
        ) : (
          <div className="text-slate-600 flex flex-col items-center gap-2 p-4 text-center">
            {item.status === 'success' ? null : (
              item.status === 'failed' ? <ICONS.Error /> : <ICONS.Video />
            )}
            <p className="text-xs">{item.error || 'Video preview will appear here'}</p>
          </div>
        )}
        
        <div className="absolute top-2 right-2">
          <StatusBadge status={item.status} />
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-200 line-clamp-1">
            {item.prompt.prompt}
          </h4>
          <p className="text-xs text-slate-500 mt-1">
            Ratio: {item.prompt.aspect_ratio} • {item.prompt.visual_style || 'Standard Workflow'}
          </p>
        </div>

        {item.status !== 'success' && item.status !== 'failed' && (
          <div className="w-full bg-slate-700 rounded-full h-1.5">
            <div 
              className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500" 
              style={{ width: `${item.progress}%` }}
            />
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-slate-700">
          <div className="flex gap-2">
            {item.videoUrl && (
              <button 
                onClick={() => downloadBlob(item.videoUrl!, `veo-video-${item.prompt.id}.mp4`)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
                title="Download Video"
              >
                <ICONS.Download />
              </button>
            )}
            {item.baseFrameUrl && (
               <button 
                onClick={() => downloadBlob(`data:image/png;base64,${item.baseFrameUrl}`, `base-frame-${item.prompt.id}.png`)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
                title="Download Base Frame"
              >
                <ICONS.Layers />
              </button>
            )}
          </div>
          
          <button 
            onClick={onRetry}
            disabled={['preparing', 'generating-base', 'generating-video', 'polling'].includes(item.status)}
            className="text-xs flex items-center gap-1 font-medium text-slate-400 hover:text-indigo-400 disabled:opacity-30"
          >
            <ICONS.Refresh />
            {item.status === 'failed' ? 'Retry' : 'Regenerate'}
          </button>
        </div>
      </div>
    </div>
  );
};
