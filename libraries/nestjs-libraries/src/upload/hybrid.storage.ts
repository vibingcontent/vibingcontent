import { statfsSync } from 'fs';
import { Readable } from 'stream';
import 'multer';
import { IUploadProvider, UploadedStream } from './upload.interface';

const GB = 1024 * 1024 * 1024;

// Keeps new files on the local disk while it has room and sends them to the
// cloud bucket once it doesn't. Every stored path is a full url, so files
// already saved in either place keep working whichever one the next upload
// picks.
export class HybridStorage implements IUploadProvider {
  constructor(
    private local: IUploadProvider,
    private cloud: IUploadProvider,
    private uploadDirectory: string,
    // stream sizes aren't known up front, so the reserve must be larger than
    // the biggest accepted upload
    private minFreeBytes: number = Number(
      process.env.UPLOAD_LOCAL_MIN_FREE_GB || 10
    ) * GB,
    private freeBytes: (dir: string) => number = (dir) => {
      const stats = statfsSync(dir);
      return stats.bavail * stats.bsize;
    }
  ) {}

  private target(size = 0): IUploadProvider {
    try {
      return this.freeBytes(this.uploadDirectory) - size > this.minFreeBytes
        ? this.local
        : this.cloud;
    } catch (err) {
      // the disk can't be read: the bucket always has room
      return this.cloud;
    }
  }

  private isLocal(filePath: string) {
    return (
      !/^https?:\/\//.test(filePath) ||
      filePath.startsWith(process.env.FRONTEND_URL + '/uploads/')
    );
  }

  uploadSimple(path: string) {
    return this.target().uploadSimple(path);
  }

  uploadFile(file: Express.Multer.File) {
    return this.target(file.size || file.buffer?.length).uploadFile(file);
  }

  uploadStream(
    stream: Readable,
    mimetype: string,
    ext: string
  ): Promise<UploadedStream> {
    return this.target().uploadStream(stream, mimetype, ext);
  }

  removeFile(filePath: string) {
    return (this.isLocal(filePath) ? this.local : this.cloud).removeFile(
      filePath
    );
  }

  publicUrl(fileName: string) {
    return this.cloud.publicUrl!(fileName);
  }
}
