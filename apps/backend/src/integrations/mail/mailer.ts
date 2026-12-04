import { env } from '../../config/env';
import { logger } from '../../lib/logger';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

class ConsoleMailer implements Mailer {
  async send(message: MailMessage) {
    logger.info({ to: message.to, subject: message.subject, from: env.MAIL_FROM }, `email (console driver):\n${message.text}`);
  }
}

export const mailer: Mailer = new ConsoleMailer();
