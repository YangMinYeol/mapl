export const publicDemoProfiles = {
  test1: {
    nickname: "익명A",
    memos: [
      "출근길에 안경 맡기기",
      "다음 주 회의 자료 훑기",
      "퇴근 후 수영",
      "초대장 답장하기",
      "냉장고에 남은 채소 정리",
      "점심시간에 우체국 들르기",
      "재택근무",
      "동료와 점심 약속",
      "보고서 표 업데이트",
      "주말 반찬 만들기",
      "운동화 세탁 맡기기",
      "가족과 저녁",
      "연차 신청하기",
      "온라인 강의 이어 듣기",
      "헬스장 이용권 확인",
      "친구 생일 선물 고르기",
      "공원 산책",
      "커피 원두 주문",
      "서랍 정리하기",
      "주말 버스 시간 확인",
      "주간 회의 안건 정리",
      "세탁기 필터 청소",
      "도서관에 빌린 책 반납",
      "팀 일정 공유",
    ],
    periods: [
      "이번 주는 두 번 운동하기",
      "냉장고부터 비우고 장보기",
      "올해는 주말마다 책 읽기",
      "제주에서 한 달 살아 보기",
    ],
    categories: [
      [
        "식비",
        "expense",
        ["회사 근처 점심", "퇴근길 저녁", "동네 마트 장보기"],
        14500,
      ],
      [
        "교통",
        "expense",
        ["교통카드 충전", "저녁 약속 택시", "주말 지하철"],
        12000,
      ],
      ["고정비", "expense", ["휴대폰 요금", "공과금", "음악 구독"], 42000],
      ["건강", "expense", ["수영장 이용권", "약국", "운동 용품"], 24000],
      ["생활용품", "expense", ["세탁세제", "주방 수납함", "수건 구입"], 16000],
      ["급여", "income", ["월 급여"], 2680000],
      ["성과급", "income", ["업무 수당"], 180000],
      ["환급", "income", ["교통비 환급"], 25000],
    ],
  },
  test2: {
    nickname: "익명B",
    memos: [
      "표지 시안 1차 전달",
      "작업실 계약서 확인",
      "동네 서점에서 신간 보기",
      "포트폴리오 이미지 고르기",
      "의뢰인과 영상 미팅",
      "주말 등산 코스 찾아보기",
      "노트북 백업",
      "프로젝트 비용 정리",
      "작업실 책상 배치 바꾸기",
      "전시 포스터 사진 정리",
      "모임에서 읽을 책 고르기",
      "촬영 일정 확인",
      "인쇄소에 원본 파일 보내기",
      "오후에 강변 걷기",
      "기차표 예매",
      "클라이언트 수정 사항 반영",
      "세금계산서 발행",
      "동네 카페에서 스케치",
      "카메라 배터리 충전",
      "여행 숙소 후보 추리기",
      "작업 계약 초안 확인",
      "친구와 전시 보기",
      "영수증 정리",
      "요리 수업 예약",
    ],
    periods: [
      "마감 전에 시안 두 가지 정리",
      "월말 외주 정산 확인",
      "올해 독서 기록 모으기",
      "동네 독립서점 지도 만들기",
    ],
    categories: [
      [
        "생활비",
        "expense",
        ["작업실 근처 점심", "시장 장보기", "집에서 마실 차"],
        18000,
      ],
      [
        "작업비",
        "expense",
        ["테스트 인쇄", "디자인 도구 구독", "작업실 이용료"],
        57000,
      ],
      ["취미", "expense", ["독립출판물", "전시 입장권", "필름 구입"], 23000],
      ["여행", "expense", ["기차표", "여행용 파우치", "숙소 예약금"], 38000],
      [
        "모임",
        "expense",
        ["독서모임 카페", "친구 생일 선물", "작업 모임 저녁"],
        26000,
      ],
      ["외주", "income", ["디자인 작업 정산"], 1320000],
      ["강의", "income", ["워크숍 진행비"], 240000],
      ["판매", "income", ["엽서 판매 정산"], 54000],
    ],
  },
};

publicDemoProfiles.mapldemo = {
  ...publicDemoProfiles.test1,
  nickname: "마플체험",
  password: "MaplDemo1!",
};

// 선택한 시연 계정은 탭에 보관하고, 실제 체험 기록은 프로필별로 브라우저에 저장한다.
const activeProfileKey = "mapl:public-demo-profile";

export function getActiveDemoProfile() {
  try {
    const value = sessionStorage.getItem(activeProfileKey);
    return Object.hasOwn(publicDemoProfiles, value) ? value : null;
  } catch {
    return null;
  }
}

export function setActiveDemoProfile(value) {
  if (Object.hasOwn(publicDemoProfiles, value))
    sessionStorage.setItem(activeProfileKey, value);
  else if (getActiveDemoProfile()) sessionStorage.removeItem(activeProfileKey);
}
