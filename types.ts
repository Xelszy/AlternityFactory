export interface FileContent {
    name: string;
    content: string;
}

export enum ProcessingStatus {
    IDLE = 'IDLE',
    LOADING = 'LOADING',
    SUCCESS = 'SUCCESS',
    ERROR = 'ERROR'
}

export interface GenerationConfig {
    charFile: string;
    bgFile: string;
}