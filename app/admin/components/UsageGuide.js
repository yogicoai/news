'use client';

import { useEffect, useState } from 'react';
import styles from '../admin.module.css';

const OPEN_KEY = 'yogibonews.guideOpen';

// 마케터가 "이 글은 왜 검수대기에 없어요?"라고 물을 때 답이 되는 기준을 어드민 맨 위에 둔다.
// 기준의 원본은 서버(adminChat/server/yogibonews)의 pipeline/classify.js·runPipeline.js — 그쪽 기준을 바꾸면 여기도 같이 고친다.
export default function UsageGuide() {
  const [open, setOpen] = useState(true);

  // 한 번 접어 두면 다음에 들어와도 접힌 채로 둔다
  useEffect(() => {
    if (localStorage.getItem(OPEN_KEY) === '0') setOpen(false);
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    localStorage.setItem(OPEN_KEY, next ? '1' : '0');
  }

  return (
    <section className={styles.guide}>
      <div className={styles.guideHead}>
        <div>
          <strong>📘 사용방법</strong>
          <span className={styles.guideSummary}>
            {' '}— 원본 › 검수대기 › 라이브 순서로 넘어가고, 라이브(매거진 게시)는 사람이 ‘발행’을 눌러야만 올라갑니다.
          </span>
        </div>
        <button className={styles.linkBtn} onClick={toggle}>{open ? '접기' : '펼치기'}</button>
      </div>

      {open && (
        <>
          <div className={styles.guideGrid}>
            <div className={styles.guideCard}>
              <h4>① 원본 → 검수대기: AI가 자동으로 넘기는 기준</h4>
              <p>일본 블로그 새 글이 자동 수집되면 원본으로 들어오고, AI가 바로 판단합니다.</p>
              <ul>
                <li>
                  <b>제외됨으로</b> — 일본 지역 행사·팝업·협찬 / 일본 매장·배송·시스템 공지 / 국내에서 안 파는 제품이 중심인 글 /
                  일본 한정 콜라보 / 기간 한정 할인·캠페인(기간이 지났거나 실을 즈음 의미 없는 것). 사유가 함께 적힙니다.
                </li>
                <li>
                  <b>원본에 남음</b> — 본문이 거의 없거나 이미지뿐(✋) · AI가 꺼져 있어 아직 판단 전(⏳) · 재편집 실패(⚠️)
                </li>
                <li>
                  <b>검수대기로</b> — 위에 해당하지 않으면 AI가 한국 독자용 기사로 다시 쓰고, 일본 제품은 국내몰 상품으로 연결해서 보냅니다.
                </li>
              </ul>
              <p className={styles.guideNote}>
                국내 판매 제품 소개·활용법·브랜드 스토리·계절 추천은 일본 기념일을 계기로 쓴 글이어도 통과합니다. 여러 제품 중 일부만
                국내 미판매면 그 부분만 빼고 통과합니다.
              </p>
            </div>

            <div className={styles.guideCard}>
              <h4>② 원본에 남은 글 넘기기</h4>
              <ul>
                <li><b>AI 재편집</b> — 한국어 기사로 다시 써서 검수대기로 (건당 약 $0.3)</li>
                <li><b>검수대기로 보내기</b> — AI 없이 지금 내용 그대로</li>
                <li><b>단순 번역</b> — 구글 번역 초벌. 편집창에만 채워지니 저장해야 반영</li>
                <li><b>✅ 제외 기준 통과</b> — 예전 글이라 판단만 해 둔 것. 실을 거면 AI 재편집</li>
              </ul>
            </div>

            <div className={styles.guideCard}>
              <h4>③ 검수대기 → 라이브</h4>
              <ul>
                <li><b>검수 포인트</b>(AI가 뺀 내용·바꾼 부분·확인할 사실)를 보고, 미리보기·편집하기로 고친 뒤 저장</li>
                <li><b>발행</b> — 매거진 맨 위에 올라감</li>
                <li><b>발행 안 함</b> — 제외됨으로 (나중에 되돌리기 가능)</li>
                <li><b>라이브 탭</b> — 드래그로 쇼핑몰 노출 순서 변경, ‘라이브 내리기’로 검수대기로</li>
              </ul>
            </div>
          </div>
          <p className={styles.guideFoot}>
            편집하기: 글자는 더블클릭, 링크·이미지는 클릭해서 고치고(이미지 교체·삭제), 새 사진은 <b>🖼 이미지 추가</b> → 넣을 문단 클릭. <b>저장</b>을
            눌러야 반영됩니다 · 제외됨 탭도 가끔 확인하세요 — 잘못 빠진 글은
            ‘제외 취소’로 원본에 되돌립니다.
          </p>
        </>
      )}
    </section>
  );
}
