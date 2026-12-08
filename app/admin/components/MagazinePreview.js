'use client';

import { useEffect, useRef, useState } from 'react';
import styles from '../admin.module.css';

const PRETENDARD = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.css';
const EDITABLE_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, td, th, blockquote, span, a';
// 이미지를 넣을 자리를 고를 때 기준이 되는 덩어리
const BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, table, img, figure, hr, ul, ol';
// AI 재편집(v5)이 본문 이미지에 쓰는 모양과 같게 맞춘다
export const IMAGE_STYLE = 'width:100%;display:block;border-radius:6px;margin:20px 0';

export function imageTag(url, alt = '') {
  const safeAlt = String(alt).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<img src="${url}" alt="${safeAlt}" style="${IMAGE_STYLE}" />`;
}

// 매거진 팝업 본문(.nl-popup-body)과 같은 조건으로 렌더링한다. 스크립트는 실행하지 않는다.
// 미리보기에서는 링크가 새 탭으로 열리고, 편집 모드에서는 글자·링크·이미지에 편집 표시를 준다.
function buildDoc(html, editing) {
  const modeCss = editing
    ? `${EDITABLE_SELECTOR.split(', ').map((s) => `${s}:hover`).join(', ')} { outline: 1px dashed rgba(63, 166, 211, 0.6); outline-offset: 2px; cursor: text; }
  a, a * { cursor: pointer !important; }
  a:hover { outline: 2px solid rgba(63, 166, 211, 0.9) !important; }
  img:not(a img):hover { outline: 3px solid rgba(63, 166, 211, 0.9); outline-offset: 2px; cursor: pointer; }
  [contenteditable] { outline: 2px solid #3fa6d3 !important; outline-offset: 2px; background: rgba(63, 166, 211, 0.06); cursor: text; }
  body.yb-placing, body.yb-placing * { cursor: copy !important; }
  body.yb-placing *:hover { outline: none !important; }`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8">${editing ? '' : '<base target="_blank">'}
<link rel="stylesheet" href="${PRETENDARD}">
<style>
  body { margin: 0; padding: 20px 24px 28px; font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif;
         font-size: 14px; line-height: 1.75; color: #333; background: #fff; }
  img { max-width: 100%; height: auto; border-radius: 10px; margin: 8px 0; }
  ${modeCss}
</style></head><body>${html || '<p style="color:#aaa">내용이 없습니다.</p>'}</body></html>`;
}

function supportsPlaintextOnly() {
  const el = document.createElement('div');
  el.contentEditable = 'plaintext-only';
  return el.contentEditable === 'plaintext-only';
}

// 클릭한 곳에서 이미지를 "이 아래에" 넣을 덩어리를 찾는다.
// 가로 배치(제목 장식·상품 카드)·목록·표·배경 상자 안을 눌렀으면 그 묶음 전체 아래에 넣어 레이아웃이 깨지지 않게 한다.
function findAnchor(doc, target) {
  const body = doc.body;
  let el = target?.nodeType === 1 ? target : target?.parentElement;
  if (!el || el === body || !body.contains(el)) return null;
  el = el.closest(BLOCK_SELECTOR) || el;

  const view = doc.defaultView;
  const bodyH = body.getBoundingClientRect().height || 1;
  const small = (n) => n.getBoundingClientRect().height < bodyH * 0.5;
  let anchor = el;
  for (let n = el; n && n !== body; n = n.parentElement) {
    const cs = view.getComputedStyle(n);
    const grouped = /flex|grid/.test(cs.display) || ['A', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'FIGURE'].includes(n.tagName);
    const bg = cs.backgroundColor;
    const boxed =
      n.tagName === 'DIV' &&
      ((bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)') || parseFloat(cs.borderTopWidth) > 0 || parseFloat(cs.borderLeftWidth) > 0);
    if ((grouped || boxed) && small(n)) anchor = n;
  }
  // 본문 전체를 감싼 껍데기(여백 부분)를 누른 경우 — 자리가 애매하므로 고르지 않는다
  if (!small(anchor) && anchor.querySelectorAll('p, img').length > 3) return null;
  return anchor;
}

// 덩어리의 위쪽 절반을 가리키면 그 앞, 아래쪽 절반이면 그 뒤 — 맨 위(큰 제목 앞)에도 넣을 수 있게
function sideOf(anchor, clientY) {
  const r = anchor.getBoundingClientRect();
  return clientY < r.top + r.height / 2 ? 'before' : 'after';
}

function fileName(src) {
  return decodeURIComponent(String(src || '').split('?')[0].split('/').pop() || '');
}

// 팝업 머리의 제목(매거진 카드·팝업 제목) — 편집 모드에서만 더블클릭으로 고친다
function EditableTitle({ title, editing, onTitleChange }) {
  const [draft, setDraft] = useState(null);

  if (!editing || !onTitleChange) return <h3>{title || '(제목 없음)'}</h3>;

  if (draft === null) {
    return (
      <h3 className={styles.popupTitleEditable} onDoubleClick={() => setDraft(title || '')} title="더블클릭해서 제목 수정">
        {title || '(제목 없음)'}
      </h3>
    );
  }

  const finish = (commit) => {
    if (commit && draft.trim() && draft !== title) onTitleChange(draft.trim());
    setDraft(null);
  };

  return (
    <input
      className={styles.popupTitleInput}
      value={draft}
      autoFocus
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(true)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        }
      }}
    />
  );
}

/**
 * mode="preview": 보기 전용. 링크는 새 탭으로 열려 주소를 확인할 수 있다.
 * mode="edit": 미리보기와 같은 화면에서 글자 더블클릭 수정, 링크 클릭 시 주소 확인·수정 창,
 *   이미지 클릭 시 교체·삭제·설명 창, placingImages가 오면 클릭한 문단 아래에 이미지를 넣는다.
 * 고친 결과는 onChange(본문 HTML)/onTitleChange로 올려 보내고, 저장은 부모의 저장 버튼으로 한다.
 * onUploadImages(files) → 업로드된 URL 배열 (실패 시 빈 배열, 알림은 부모가 한다)
 */
export default function MagazinePreview({
  title,
  html,
  showHead = true,
  mode = 'preview',
  onChange,
  onTitleChange,
  onUploadImages,
  placingImages,
  onPlaceDone,
  imageAlt = '',
}) {
  const editing = mode === 'edit';
  const frameRef = useRef(null);
  const wrapRef = useRef(null);
  const [height, setHeight] = useState(480);
  const [linkBox, setLinkBox] = useState(null);
  const [imageBox, setImageBox] = useState(null);
  const [placeMark, setPlaceMark] = useState(null);
  // iframe 이벤트는 처음 불러올 때 한 번만 연결되므로, 매번 바뀌는 값은 ref로 넘긴다
  const placingRef = useRef(null);
  const anchorRef = useRef(null);
  const live = useRef({});
  live.current = { onUploadImages, onPlaceDone, imageAlt };
  placingRef.current = editing && placingImages?.length ? placingImages : null;
  // 편집으로 올려 보낸 HTML이 다시 내려올 때 iframe을 새로 그리지 않도록(스크롤·편집 위치 유지) 기억해 둔다
  const emittedRef = useRef(null);
  const docRef = useRef({ html: undefined, editing: undefined, doc: '' });
  if ((docRef.current.html !== html && html !== emittedRef.current) || docRef.current.editing !== editing) {
    docRef.current = { html, editing, doc: buildDoc(html, editing) };
  }

  // documentElement.scrollHeight는 iframe 높이보다 작아지지 않아서, 긴 글 다음 짧은 글을 보면 빈 공간이 남는다 → 본문 실제 높이로 잰다
  function measure() {
    const body = frameRef.current?.contentDocument?.body;
    if (body) setHeight(Math.ceil(body.getBoundingClientRect().height) + 4);
  }

  function emit(doc) {
    const next = doc.body.innerHTML;
    emittedRef.current = next;
    onChange?.(next);
    measure();
  }

  function startEditing(doc, el) {
    const before = el.innerHTML;
    el.contentEditable = supportsPlaintextOnly() ? 'plaintext-only' : 'true';
    el.focus();

    const finish = (commit) => {
      el.removeEventListener('keydown', onKey);
      el.removeEventListener('blur', onBlur);
      el.removeEventListener('input', measure);
      if (!commit) el.innerHTML = before;
      el.removeAttribute('contenteditable');
      if (commit && el.innerHTML !== before) emit(doc);
      else measure();
    };
    const onKey = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        finish(true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      }
    };
    const onBlur = () => finish(true);
    el.addEventListener('keydown', onKey);
    el.addEventListener('blur', onBlur);
    el.addEventListener('input', measure);
  }

  // iframe 안 요소의 위치를 바깥 상자(wrap) 기준 좌표로 바꾼다 (iframe은 글 길이만큼 늘어나 안쪽 스크롤이 없다)
  function rectInWrap(el) {
    const frameRect = frameRef.current.getBoundingClientRect();
    const wrapRect = wrapRef.current.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const dx = frameRect.left - wrapRect.left;
    const dy = frameRect.top - wrapRect.top;
    return { top: dy + r.top, bottom: dy + r.bottom, left: dx + r.left, width: r.width, height: r.height, wrapW: wrapRect.width, wrapH: wrapRect.height };
  }

  // 편집 모드에서 링크·이미지를 클릭하면 iframe 위에 작은 창을 띄운다
  function boxPosition(el, boxH) {
    const r = rectInWrap(el);
    const below = r.bottom + 6;
    return {
      top: below + boxH > r.wrapH ? Math.max(8, r.top - boxH - 6) : below,
      left: Math.max(8, Math.min(r.left, r.wrapW - 368)),
    };
  }

  function openLinkBox(a) {
    setImageBox(null);
    setLinkBox({ el: a, href: a.getAttribute('href') || '', text: a.textContent.trim(), ...boxPosition(a, 160) });
  }

  function openImageBox(img) {
    setLinkBox(null);
    const pos = boxPosition(img, 170);
    // 큰 이미지는 아래쪽에 창이 뜨면 안 보이므로 이미지 위쪽 안에 띄운다
    const r = rectInWrap(img);
    setImageBox({ el: img, src: img.getAttribute('src') || '', alt: img.getAttribute('alt') || '', ...pos, top: r.height > 260 ? r.top + 12 : pos.top });
  }

  function watchImage(img) {
    img.addEventListener('load', measure, { once: true });
  }

  async function replaceImage(file, alt) {
    const doc = frameRef.current?.contentDocument;
    const box = imageBox;
    if (!doc || !box) return;
    const [url] = (await live.current.onUploadImages?.([file])) || [];
    if (!url) return;
    watchImage(box.el);
    box.el.setAttribute('src', url);
    box.el.setAttribute('alt', alt);
    setImageBox(null);
    emit(doc);
  }

  function applyImageAlt(alt) {
    const doc = frameRef.current?.contentDocument;
    if (!doc || !imageBox) return;
    if (alt !== imageBox.alt) {
      imageBox.el.setAttribute('alt', alt);
      emit(doc);
    }
    setImageBox(null);
  }

  function deleteImage() {
    const doc = frameRef.current?.contentDocument;
    if (!doc || !imageBox) return;
    if (!confirm('이 이미지를 본문에서 뺄까요? (저장 전까지는 되돌릴 수 있어요 — 다른 글을 누르면 버려집니다)')) return;
    imageBox.el.remove();
    setImageBox(null);
    emit(doc);
  }

  // ── 이미지 넣을 자리 고르기 ── (자리 = { el: 기준 덩어리, side: 'before' | 'after' })
  function markAnchor(anchor, side = 'after') {
    const prev = anchorRef.current;
    if (prev?.el === anchor && prev?.side === side) return;
    if (!anchor && !prev) return;
    anchorRef.current = anchor ? { el: anchor, side } : null;
    if (!anchor) return setPlaceMark(null);
    const r = rectInWrap(anchor);
    setPlaceMark({ top: r.top, left: r.left, width: r.width, height: r.height, side });
  }

  function placeImages(doc, spot) {
    const urls = placingRef.current;
    if (!urls || !spot?.el) return;
    let prev = null;
    for (const url of urls) {
      const holder = doc.createElement('div');
      holder.innerHTML = imageTag(url, live.current.imageAlt);
      const img = holder.firstElementChild;
      watchImage(img);
      if (prev) prev.insertAdjacentElement('afterend', img);
      else spot.el.insertAdjacentElement(spot.side === 'before' ? 'beforebegin' : 'afterend', img);
      prev = img;
    }
    anchorRef.current = null;
    setPlaceMark(null);
    emit(doc);
    live.current.onPlaceDone?.(true);
  }

  // 자리 고르기 모드 켜고 끄기: 커서 모양 + Esc 취소
  const placing = Boolean(editing && placingImages?.length);
  useEffect(() => {
    const doc = frameRef.current?.contentDocument;
    doc?.body?.classList.toggle('yb-placing', placing);
    if (!placing) {
      anchorRef.current = null;
      setPlaceMark(null);
      return;
    }
    setLinkBox(null);
    setImageBox(null);
    const onKey = (e) => {
      if (e.key === 'Escape') live.current.onPlaceDone?.(false);
    };
    window.addEventListener('keydown', onKey);
    doc?.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      doc?.removeEventListener('keydown', onKey);
    };
  }, [placing]);

  function applyLink(href) {
    const doc = frameRef.current?.contentDocument;
    if (!linkBox || !doc) return;
    if (href.trim() && href.trim() !== linkBox.href) {
      linkBox.el.setAttribute('href', href.trim());
      emit(doc);
    }
    setLinkBox(null);
  }

  function handleLoad() {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    setLinkBox(null);
    setImageBox(null);
    measure();
    doc.querySelectorAll('img').forEach((img) => img.addEventListener('load', measure));
    if (!editing) return;
    doc.body.classList.toggle('yb-placing', Boolean(placingRef.current));

    // 문단 사이 여백 위에서는 자리가 안 잡히므로, 마지막으로 표시한 자리를 유지한다 (선이 깜빡이지 않게)
    doc.addEventListener('mousemove', (e) => {
      if (!placingRef.current) return;
      const anchor = findAnchor(doc, e.target);
      if (anchor) markAnchor(anchor, sideOf(anchor, e.clientY));
    });
    doc.documentElement.addEventListener('mouseleave', () => markAnchor(null));
    doc.addEventListener('click', (e) => {
      if (placingRef.current) {
        e.preventDefault();
        // 보이는 파란 선 자리 그대로 넣는다 (여백을 눌러도 표시된 자리에)
        const anchor = findAnchor(doc, e.target);
        placeImages(doc, anchor ? { el: anchor, side: sideOf(anchor, e.clientY) } : anchorRef.current);
        return;
      }
      const a = e.target.closest?.('a');
      if (a && !a.isContentEditable) {
        e.preventDefault();
        openLinkBox(a);
        return;
      }
      if (e.target.tagName === 'IMG') openImageBox(e.target);
    });
    doc.addEventListener('dblclick', (e) => {
      if (placingRef.current) return;
      const el = e.target.closest?.(EDITABLE_SELECTOR);
      if (!el || el.isContentEditable || !el.textContent.trim()) return;
      setLinkBox(null);
      setImageBox(null);
      startEditing(doc, el);
    });
  }

  return (
    <div className={styles.popupBox} ref={wrapRef} style={{ position: 'relative' }}>
      {placing && (
        <div className={styles.placeBar}>
          <span>
            📍 이미지 {placingImages.length}장을 넣을 곳의 <b>문단을 클릭</b>하세요 — 문단 위쪽을 누르면 그 위, 아래쪽을 누르면 그 아래(파란 선 자리)에 들어갑니다
          </span>
          <button className={styles.secondaryBtn} onClick={() => onPlaceDone?.(false)}>취소 (Esc)</button>
        </div>
      )}
      {showHead && (
        <div className={styles.popupHead}>
          <EditableTitle title={title} editing={editing} onTitleChange={onTitleChange} />
          <span className={styles.popupClose}>×</span>
        </div>
      )}
      <iframe
        ref={frameRef}
        title="매거진 미리보기"
        className={styles.popupFrame}
        style={{ height }}
        srcDoc={docRef.current.doc}
        sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        onLoad={handleLoad}
      />
      {placing && placeMark && (
        <>
          <div className={styles.placeOutline} style={{ top: placeMark.top - 3, left: placeMark.left - 3, width: placeMark.width + 6, height: placeMark.height + 6 }} />
          <div
            className={`${styles.placeLine} ${placeMark.side === 'before' ? styles.placeLineBefore : ''}`}
            style={{ top: placeMark.side === 'before' ? placeMark.top - 8 : placeMark.top + placeMark.height + 6, left: placeMark.left, width: placeMark.width }}
          >
            <span>{placeMark.side === 'before' ? '이 위에 이미지가 들어갑니다' : '여기에 이미지가 들어갑니다'}</span>
          </div>
        </>
      )}
      {linkBox && <LinkBox box={linkBox} onApply={applyLink} onClose={() => setLinkBox(null)} />}
      {imageBox && (
        <ImageBox key={imageBox.src} box={imageBox} onReplace={replaceImage} onApply={applyImageAlt} onDelete={deleteImage} onClose={() => setImageBox(null)} />
      )}
    </div>
  );
}

function ImageBox({ box, onReplace, onApply, onDelete, onClose }) {
  const [alt, setAlt] = useState(box.alt);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  return (
    <div className={styles.linkBox} style={{ top: box.top, left: box.left }}>
      <div className={styles.linkBoxHead}>
        <span>🖼 본문 이미지</span>
        <button className={styles.linkBoxClose} onClick={onClose}>×</button>
      </div>
      <div className={styles.linkBoxMeta} title={box.src}>{fileName(box.src).slice(0, 48)}</div>
      <input
        className={styles.linkBoxInput}
        value={alt}
        placeholder="이미지 설명 (검색·화면낭독용, 예: 거실에 놓인 요기보 맥스)"
        autoFocus
        onChange={(e) => setAlt(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onApply(alt.trim());
          if (e.key === 'Escape') onClose();
        }}
      />
      <div className={styles.linkBoxActions}>
        <button className={styles.dangerBtn} onClick={onDelete} disabled={uploading}>삭제</button>
        <button className={styles.secondaryBtn} onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? '올리는 중…' : '다른 이미지로 교체'}
        </button>
        <button className={styles.publishBtn} onClick={() => onApply(alt.trim())} disabled={uploading}>설명 적용</button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setUploading(true);
            try {
              await onReplace(file, alt.trim());
            } finally {
              setUploading(false);
            }
          }}
        />
      </div>
    </div>
  );
}

function LinkBox({ box, onApply, onClose }) {
  const [href, setHref] = useState(box.href);
  const isProduct = /yogibo\.kr\/product\//.test(href);
  const productNo = (href.match(/product_no=(\d+)/) || [])[1];
  return (
    <div className={styles.linkBox} style={{ top: box.top, left: box.left }}>
      <div className={styles.linkBoxHead}>
        <span>🔗 {box.text ? `"${box.text.slice(0, 24)}${box.text.length > 24 ? '…' : ''}"` : '링크'}</span>
        <button className={styles.linkBoxClose} onClick={onClose}>×</button>
      </div>
      {isProduct && productNo && <div className={styles.linkBoxMeta}>국내몰 상품 {productNo}번</div>}
      <input
        className={styles.linkBoxInput}
        value={href}
        autoFocus
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onApply(href);
          if (e.key === 'Escape') onClose();
        }}
      />
      <div className={styles.linkBoxActions}>
        <button className={styles.secondaryBtn} onClick={() => window.open(href, '_blank', 'noopener')} disabled={!href}>
          새 탭에서 열기
        </button>
        <button className={styles.publishBtn} onClick={() => onApply(href)}>주소 적용</button>
      </div>
    </div>
  );
}
