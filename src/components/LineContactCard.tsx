import React, { useRef } from 'react';
import {
  Download,
  ExternalLink,
  Maximize2,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { SpotlightCard } from './SpotlightCard';
import { LINE_CONTACT_GROUP_URL, LINE_CONTACT_QR_SRC } from '../data/rulesData';

interface LineContactCardProps {
  variant?: 'full' | 'compact';
  className?: string;
  id?: string;
}

export const LineContactCard: React.FC<LineContactCardProps> = ({
  variant = 'full',
  className = '',
  id,
}) => {
  const qrDialogRef = useRef<HTMLDialogElement>(null);

  if (variant === 'compact') {
    return (
      <>
        <div id={id} className={`line-contact-compact ${className}`.trim()}>
          <div className="line-contact-compact-head">
            <span className="line-badge-pill">
              <MessageCircle size={13} aria-hidden="true" />
              LINE สอบถามการแข่งขัน
            </span>
          </div>
          <div className="line-contact-compact-body">
            <button
              type="button"
              className="line-qr-thumb-btn"
              onClick={() => qrDialogRef.current?.showModal()}
              aria-label="คลิกเพื่อขยาย QR Code LINE สำหรับติดต่อสอบถามเกี่ยวกับการแข่งขัน"
            >
              <img
                src={LINE_CONTACT_QR_SRC}
                alt="QR Code LINE สำหรับติดต่อสอบถามเกี่ยวกับการแข่งขัน EDU ZERO ERROR"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="line-qr-img"
              />
            </button>
            <div style={{ minInlineSize: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)', marginBlockEnd: '0.2rem' }}>
                ติดต่อสอบถามเกี่ยวกับการแข่งขัน
              </div>
              <p style={{ margin: '0 0 0.6rem', fontSize: '0.79rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                สแกน QR Code หรือกดปุ่มเพื่อเข้ากลุ่ม LINE สอบถามกติกาและการสมัครกับทีมงานโดยตรง
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                <a
                  href={LINE_CONTACT_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-line btn-sm"
                >
                  <MessageCircle size={14} aria-hidden="true" />
                  เปิดกลุ่ม LINE
                </a>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => qrDialogRef.current?.showModal()}
                >
                  <Maximize2 size={13} aria-hidden="true" />
                  ขยาย QR
                </button>
              </div>
            </div>
          </div>
        </div>

        <LineQrDialog dialogRef={qrDialogRef} />
      </>
    );
  }

  return (
    <>
      <SpotlightCard
        id={id}
        className={`line-contact-card ${className}`.trim()}
        data-reveal=""
      >
        <div className="line-contact-grid">
          <div className="line-contact-info">
            <span className="line-badge-pill">
              <MessageCircle size={14} aria-hidden="true" />
              OFFICIAL LINE INQUIRY • ติดต่อสอบถาม
            </span>
            <h3
              style={{
                fontSize: 'clamp(1.3rem, 1.05rem + 0.9vw, 1.7rem)',
                margin: '0.6rem 0 0.45rem',
              }}
            >
              ติดต่อสอบถามเกี่ยวกับการแข่งขันผ่าน LINE
            </h3>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.92rem',
                margin: '0 0 1rem',
                maxWidth: '46ch',
                lineHeight: 1.58,
              }}
            >
              หากมีข้อสงสัยเกี่ยวกับกติกา การส่งเอกสาร การสมัครแข่งขัน หรือรายละเอียดวันงาน
              สามารถสแกน QR Code หรือกดปุ่มด้านล่างเพื่อเข้ากลุ่ม LINE สอบถามทีมงานผู้จัดได้โดยตรง
            </p>

            <div className="line-contact-meta">
              <span className="line-contact-meta-item">
                <Phone size={14} style={{ color: 'var(--brand-red)', flexShrink: 0 }} aria-hidden="true" />
                โทร. 098-805-5758 (ผู้ติดต่อประสานงาน)
              </span>
              <span className="line-contact-meta-item">
                เพจเฟซบุ๊ก: Computer Education NPU Thailand
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', marginBlockStart: '1.1rem' }}>
              <a
                href={LINE_CONTACT_GROUP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-line"
              >
                <MessageCircle size={17} aria-hidden="true" />
                เข้าร่วมกลุ่ม LINE สอบถาม
                <ExternalLink size={15} aria-hidden="true" />
              </a>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => qrDialogRef.current?.showModal()}
              >
                <Maximize2 size={16} aria-hidden="true" />
                ขยาย QR Code
              </button>
              <a
                href={LINE_CONTACT_QR_SRC}
                download="CE-NPU-Robotics-LINE-QR.png"
                className="btn btn-ghost"
              >
                <Download size={16} aria-hidden="true" />
                บันทึกภาพ QR
              </a>
            </div>
          </div>

          <div className="line-contact-qr-col">
            <button
              type="button"
              className="line-qr-frame"
              onClick={() => qrDialogRef.current?.showModal()}
              aria-label="คลิกเพื่อขยาย QR Code LINE ติดต่อสอบถามเกี่ยวกับการแข่งขัน"
            >
              <img
                src={LINE_CONTACT_QR_SRC}
                alt="QR Code LINE สำหรับติดต่อสอบถามเกี่ยวกับการแข่งขัน EDU ZERO ERROR"
                width={176}
                height={176}
                loading="lazy"
                decoding="async"
                className="line-qr-img"
              />
              <span className="line-qr-caption">
                <Maximize2 size={12} aria-hidden="true" />
                สแกนด้วยแอป LINE เพื่อสอบถาม
              </span>
            </button>
          </div>
        </div>
      </SpotlightCard>

      <LineQrDialog dialogRef={qrDialogRef} />
    </>
  );
};

interface LineQrDialogProps {
  dialogRef: React.RefObject<HTMLDialogElement>;
}

export const LineQrDialog: React.FC<LineQrDialogProps> = ({ dialogRef }) => {
  return (
    <dialog
      ref={dialogRef}
      className="app-dialog line-qr-dialog"
      aria-label="QR Code LINE สำหรับติดต่อสอบถามเกี่ยวกับการแข่งขัน"
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '0.95rem 1.25rem',
          borderBlockEnd: '1px solid var(--hairline)',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <MessageCircle size={18} style={{ color: '#06C755', flexShrink: 0 }} aria-hidden="true" />
          <strong style={{ fontFamily: 'var(--font-display)', fontSize: '0.98rem' }}>
            LINE ติดต่อสอบถามเกี่ยวกับการแข่งขัน
          </strong>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => dialogRef.current?.close()}
          aria-label="ปิดหน้าต่าง QR Code LINE"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div style={{ padding: '1.5rem 1.25rem', textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-block',
            background: '#ffffff',
            padding: '1rem',
            borderRadius: '22px',
            boxShadow: '0 10px 30px rgba(15, 23, 42, 0.12)',
            border: '1px solid rgba(15, 23, 42, 0.08)',
          }}
        >
          <img
            src={LINE_CONTACT_QR_SRC}
            alt="QR Code LINE สำหรับติดต่อสอบถามเกี่ยวกับการแข่งขัน EDU ZERO ERROR"
            width={230}
            height={230}
            style={{ display: 'block', width: 230, height: 230, objectFit: 'contain' }}
          />
        </div>

        <p style={{ margin: '1rem auto 1.15rem', maxWidth: '34ch', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          สแกน QR Code ด้วยแอป <strong>LINE</strong> หรือกดปุ่มด้านล่างเพื่อเข้ากลุ่มสอบถามรายละเอียดการแข่งขันกับทีมงาน
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.6rem' }}>
          <a
            href={LINE_CONTACT_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-line btn-sm"
          >
            <MessageCircle size={15} aria-hidden="true" />
            เปิดในแอป LINE
            <ExternalLink size={14} aria-hidden="true" />
          </a>
          <a
            href={LINE_CONTACT_QR_SRC}
            download="CE-NPU-Robotics-LINE-QR.png"
            className="btn btn-secondary btn-sm"
          >
            <Download size={14} aria-hidden="true" />
            บันทึกภาพ QR
          </a>
        </div>
      </div>
    </dialog>
  );
};
