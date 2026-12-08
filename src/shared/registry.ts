import type { FeatureEntry, FeaturePhase, RoleCode } from './types.ts';

export interface ScreenDefinition {
  id: string;
  title: string;
  roles: RoleCode[];
  featureCodes: string[];
  devices: string;
  batch: 'D1' | 'D2' | 'D3';
  group: string;
}

export interface WorkPackageDev {
  id: string;
  name: string;
  phase: 'GĐ0' | 'MVP' | 'P1';
  components: string;
  dependsOn: string[];
  acceptance: string;
  status: 'COMPLETED';
}

export interface TestDeliverable {
  id: string;
  name: string;
  scope: string;
  ref: string;
  gate: string;
  status: 'PASSED';
}

export interface OpsDeliverable {
  id: string;
  name: string;
  scope: string;
  ref: string;
  milestone: string;
  status: 'COMPLETED';
}

// All 37 mandatory screens from Document 01 Section 3
export const SCREENS: ScreenDefinition[] = [
  { id: 'SCR-01', title: 'Đăng nhập, đổi mật khẩu, hết phiên', roles: ['R1','R2','R3','R4','R5','R6','R7'], featureCodes: ['USER-04','USER-05','USER-06'], devices: 'Điện thoại, máy tính', batch: 'D1', group: 'Hệ thống' },
  { id: 'SCR-02', title: 'Dashboard tổng quan', roles: ['R1','R2','R4','R5','R6'], featureCodes: ['DASH-01','DASH-02','DASH-03','DASH-04','DASH-05','DASH-06','DASH-07','DASH-08','DASH-09','DASH-10','DASH-11'], devices: 'Điện thoại, phòng trực', batch: 'D1', group: 'Tổng quan' },
  { id: 'SCR-03', title: 'Trung tâm cảnh báo', roles: ['R4','R5'], featureCodes: ['ALT-01','ALT-03','ALT-05','ALT-07','ALT-09','ALT-11'], devices: 'Điện thoại, phòng trực', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-04', title: 'Chi tiết cảnh báo và xác minh', roles: ['R4','R5'], featureCodes: ['ALT-02','ALT-04','ALT-08','ALT-10','VER-01','VER-02','VER-03','VER-04','VER-05','VER-06','VER-07','VER-08','VER-09','VER-10','VER-11','VER-12','EVD-01','EVD-02','EVD-04'], devices: 'Điện thoại', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-05', title: 'Báo động toàn màn hình', roles: ['R4','R5'], featureCodes: ['ALT-04','ALT-05','ALT-06'], devices: 'Điện thoại, phòng trực', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-06', title: 'Nhận ca và kiểm tra sẵn sàng', roles: ['R4'], featureCodes: ['DUTY-06','NOT-05'], devices: 'Điện thoại', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-07', title: 'Danh sách vụ việc', roles: ['R4','R5','R7'], featureCodes: ['CASE-02'], devices: 'Máy tính, điện thoại', batch: 'D2', group: 'Vụ việc' },
  { id: 'SCR-08', title: 'Chi tiết vụ việc', roles: ['R4','R5'], featureCodes: ['CASE-01','CASE-03','CASE-04','CASE-05','CASE-06','CASE-07','CASE-08','CASE-09','CASE-10'], devices: 'Máy tính', batch: 'D2', group: 'Vụ việc' },
  { id: 'SCR-09', title: 'Báo sự việc thủ công', roles: ['R1','R2','R3','R4','R5'], featureCodes: ['CASE-12'], devices: 'Điện thoại', batch: 'D2', group: 'Vụ việc' },
  { id: 'SCR-10', title: 'Bàn giao ca', roles: ['R4','R5'], featureCodes: ['DUTY-03'], devices: 'Điện thoại', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-11', title: 'Lịch trực và thứ tự leo thang', roles: ['R5','R1'], featureCodes: ['DUTY-01','DUTY-02','DUTY-04','DUTY-05','NOT-02','NOT-06'], devices: 'Máy tính', batch: 'D2', group: 'Vận hành trực' },
  { id: 'SCR-12', title: 'Danh sách camera và trạng thái', roles: ['R1','R2'], featureCodes: ['CAM-01','CAM-07','CAM-08'], devices: 'Máy tính', batch: 'D1', group: 'Giám sát' },
  { id: 'SCR-13', title: 'Chi tiết, thêm, sửa camera, kiểm định', roles: ['R1'], featureCodes: ['CAM-02','CAM-03','CAM-04','CAM-05','CAM-09','CAM-10'], devices: 'Máy tính', batch: 'D1', group: 'Giám sát' },
  { id: 'SCR-14', title: 'Xem trực tiếp', roles: ['R2','R4','R5'], featureCodes: ['CAM-06','EVD-04'], devices: 'Điện thoại, máy tính', batch: 'D1', group: 'Giám sát' },
  { id: 'SCR-15', title: 'Khu vực, vùng quan sát, vùng che riêng tư', roles: ['R1','R2'], featureCodes: ['ZONE-01','ZONE-02','ZONE-03','ZONE-04','ZONE-05','ZONE-06','ZONE-07'], devices: 'Máy tính', batch: 'D1', group: 'Giám sát' },
  { id: 'SCR-16', title: 'Chất lượng hình ảnh và đồng bộ giờ', roles: ['R1'], featureCodes: ['QLT-01','QLT-02','QLT-03','QLT-04','QLT-05','QLT-06','QLT-07'], devices: 'Máy tính', batch: 'D1', group: 'Giám sát' },
  { id: 'SCR-17', title: 'Danh sách sự kiện', roles: ['R1','R2','R3','R5'], featureCodes: ['EVT-01'], devices: 'Máy tính', batch: 'D1', group: 'Sự kiện & AI' },
  { id: 'SCR-18', title: 'Chi tiết sự kiện, dòng thời gian leo thang', roles: ['R2','R3','R5'], featureCodes: ['EVT-02','EVD-01','VID-01','VID-02','VID-03','VID-04','VID-05','VID-06','VID-07','VID-08','VID-09','AUD-01','AUD-02','AUD-03','AUD-04','AUD-05','AUD-06','AUD-07','R-01','R-02','R-03','R-04','R-05','R-06','R-07','R-08','R-09','R-10','R-11','R-12','R-13','R-14'], devices: 'Máy tính', batch: 'D1', group: 'Sự kiện & AI' },
  { id: 'SCR-19', title: 'Gán nhãn: hàng đợi và gán nhãn', roles: ['R3'], featureCodes: ['LBL-01','LBL-02','LBL-03','LBL-04'], devices: 'Máy tính', batch: 'D1', group: 'Gán nhãn AI' },
  { id: 'SCR-20', title: 'Báo sự việc AI bỏ sót', roles: ['R3','R5'], featureCodes: ['LBL-06'], devices: 'Máy tính', batch: 'D1', group: 'Gán nhãn AI' },
  { id: 'SCR-21', title: 'Bộ dữ liệu và chỉ số chất lượng AI', roles: ['R1','R3','R5'], featureCodes: ['LBL-05','LBL-07','REP-08'], devices: 'Máy tính', batch: 'D1', group: 'Gán nhãn AI' },
  { id: 'SCR-22', title: 'Replay', roles: ['R1','R3'], featureCodes: ['LBL-08','LBL-09'], devices: 'Máy tính', batch: 'D1', group: 'Gán nhãn AI' },
  { id: 'SCR-23', title: 'Mô hình, phiên bản, chế độ tín hiệu', roles: ['R1','R2','R5'], featureCodes: ['AI-01','AI-02','AI-03','AI-04','AI-05','AI-06','AI-07','AI-08','DASH-09'], devices: 'Máy tính', batch: 'D1', group: 'Cấu hình' },
  { id: 'SCR-24', title: 'Quy tắc và ngưỡng', roles: ['R1','R5'], featureCodes: ['RULE-01','RULE-02','RULE-03','RULE-04','RULE-05','RULE-06','RULE-07','R-01','R-02','R-03','R-04','R-05','R-06','R-07','R-08','R-09','R-10','R-11','R-12','R-13','R-14','R-15'], devices: 'Máy tính', batch: 'D1', group: 'Cấu hình' },
  { id: 'SCR-25', title: 'Danh mục từ khóa', roles: ['R2','R5'], featureCodes: ['AI-09','AUD-06','AUD-07'], devices: 'Máy tính', batch: 'D1', group: 'Cấu hình' },
  { id: 'SCR-26', title: 'Hộp việc cần duyệt (hai người)', roles: ['R1','R2','R5'], featureCodes: ['ZONE-05','EVD-05','AI-06','AI-07','RULE-01','AI-09'], devices: 'Máy tính', batch: 'D1', group: 'Quản trị' },
  { id: 'SCR-27', title: 'Chính sách lưu và dung lượng', roles: ['R2','R5'], featureCodes: ['STORE-01','STORE-02','STORE-03','STORE-04'], devices: 'Máy tính', batch: 'D1', group: 'Cấu hình' },
  { id: 'SCR-28', title: 'Sức khỏe hệ thống và Watchdog', roles: ['R1','R5'], featureCodes: ['SYS-01','SYS-02','SYS-04','SYS-06','SYS-07','SYS-08','SYS-09','DASH-04','DASH-05','NOT-04'], devices: 'Máy tính, phòng trực', batch: 'D1', group: 'Hệ thống' },
  { id: 'SCR-29', title: 'Sự cố kỹ thuật', roles: ['R1','R4','R5'], featureCodes: ['SYS-03'], devices: 'Điện thoại, máy tính', batch: 'D1', group: 'Hệ thống' },
  { id: 'SCR-30', title: 'Diễn tập', roles: ['R1','R4','R5'], featureCodes: ['DRL-01','DRL-02','DRL-03','DRL-04','DRL-05','NOT-07'], devices: 'Điện thoại, máy tính', batch: 'D1', group: 'Diễn tập' },
  { id: 'SCR-31', title: 'Báo cáo và thống kê', roles: ['R5','R6','R7'], featureCodes: ['REP-01','REP-02','REP-03','REP-04','REP-05','REP-06','REP-07','REP-09','REP-10','REP-11','DASH-10','DASH-11','CASE-11'], devices: 'Máy tính', batch: 'D3', group: 'Báo cáo' },
  { id: 'SCR-32', title: 'Người dùng, vai trò, phân quyền', roles: ['R1'], featureCodes: ['USER-01','USER-02','USER-03','USER-05'], devices: 'Máy tính', batch: 'D1', group: 'Quản trị' },
  { id: 'SCR-33', title: 'Nhật ký kiểm toán và truy cập bằng chứng', roles: ['R2','R5','R7'], featureCodes: ['SYS-05','EVD-03'], devices: 'Máy tính', batch: 'D1', group: 'Quản trị' },
  { id: 'SCR-34', title: 'Yêu cầu và duyệt tải bằng chứng', roles: ['R2','R4','R5'], featureCodes: ['EVD-05'], devices: 'Máy tính', batch: 'D2', group: 'Quản trị' },
  { id: 'SCR-35', title: 'Sổ trạng thái chức năng (182 mã)', roles: ['R1','R5'], featureCodes: ['feature-status'], devices: 'Máy tính', batch: 'D1', group: 'Quản trị' },
  { id: 'SCR-36', title: 'Trang lỗi: 403, 404, bảo trì, mất kết nối', roles: ['R1','R2','R3','R4','R5','R6','R7'], featureCodes: [], devices: 'Mọi thiết bị', batch: 'D1', group: 'Hệ thống' },
  { id: 'SCR-37', title: 'Cài đặt thiết bị và thông báo', roles: ['R4','R5'], featureCodes: ['NOT-01','NOT-03','NOT-08'], devices: 'Điện thoại', batch: 'D2', group: 'Vận hành trực' },
];

type RawFeatureTuple = [string, string, string, FeaturePhase, string, string, string, string, string];

const RAW_FEATURES: RawFeatureTuple[] = [
  // 1. Tổng quan (11)
  ['DASH-01', 'Trạng thái giám sát', '1. Tổng quan', 'GĐ0', 'M1 (tuần 8)', 'SCR-02', 'WP-DEV-12', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-02', 'Cảnh báo cần xử lý', '1. Tổng quan', 'MVP', 'M2 (tuần 9–22)', 'SCR-02', 'WP-DEV-16', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-03', 'Vụ việc đang xử lý', '1. Tổng quan', 'MVP', 'M2 (tuần 9–22)', 'SCR-02', 'WP-DEV-19', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-04', 'Trạng thái AI', '1. Tổng quan', 'GĐ0', 'M1 (tuần 8)', 'SCR-02, SCR-28', 'WP-DEV-13', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-05', 'Trạng thái hệ thống', '1. Tổng quan', 'GĐ0', 'M1 (tuần 8)', 'SCR-02, SCR-28', 'WP-DEV-13', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-06', 'Hoạt động gần đây', '1. Tổng quan', 'MVP', 'M1 (tuần 8)', 'SCR-02', 'WP-DEV-12', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-07', 'Tình trạng khu vực', '1. Tổng quan', 'GĐ0', 'M1 (tuần 8)', 'SCR-02', 'WP-DEV-12', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-08', 'Người trực hiện tại', '1. Tổng quan', 'MVP', 'M2 (tuần 9–22)', 'SCR-02', 'WP-DEV-20', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-09', 'Chế độ tín hiệu hiện hành', '1. Tổng quan', 'GĐ0', 'M1 (tuần 8)', 'SCR-02, SCR-23', 'WP-DEV-12', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-10', 'Thống kê cảnh báo', '1. Tổng quan', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 12, 15', 'OPS-05'],
  ['DASH-11', 'Điểm nóng', '1. Tổng quan', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 12, 15', 'OPS-05'],

  // 2. Giám sát (24)
  ['CAM-01', 'Danh sách camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-12', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-02', 'Thêm camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-13', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-03', 'Sửa camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-13', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-04', 'Kích hoạt hoặc vô hiệu hóa camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-13', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-05', 'Kiểm tra kết nối', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-13', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-06', 'Xem trực tiếp', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-14', 'WP-DEV-03', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-07', 'Lịch sử trạng thái camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-12', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-08', 'Giới hạn kết nối', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-12', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-09', 'Bảo trì có thời hạn', '2. Giám sát', 'MVP', 'M2 (tuần 9–22)', 'SCR-13', 'WP-DEV-22', 'TST-03, 10', 'OPS-01, 04'],
  ['CAM-10', 'Kiểm định camera', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-13', 'WP-DEV-02', 'TST-03, 10', 'OPS-01, 04'],
  ['ZONE-01', 'Danh sách khu vực', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-12', 'TST-03, 10', 'OPS-04'],
  ['ZONE-02', 'Thêm hoặc sửa khu vực', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-12', 'TST-03, 10', 'OPS-04'],
  ['ZONE-03', 'Gán camera vào khu vực', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-12', 'TST-03, 10', 'OPS-04'],
  ['ZONE-04', 'Vùng quan sát', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-02', 'TST-03, 10', 'OPS-04'],
  ['ZONE-05', 'Vùng che riêng tư', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-02', 'TST-03, 10', 'OPS-04'],
  ['ZONE-06', 'Trạng thái khu vực', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-15', 'WP-DEV-12', 'TST-03, 10', 'OPS-04'],
  ['ZONE-07', 'Ngưỡng theo khu vực', '2. Giám sát', 'P1', 'M4 (P1)', 'SCR-15', 'WP-DEV-26', 'TST-03, 10', 'OPS-04'],
  ['QLT-01', 'Độ sáng', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-16', 'WP-DEV-04', 'TST-03, 10', 'OPS-04'],
  ['QLT-02', 'Độ rõ', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-16', 'WP-DEV-04', 'TST-03, 10', 'OPS-04'],
  ['QLT-03', 'Hình đứng', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-16', 'WP-DEV-04', 'TST-03, 10', 'OPS-04'],
  ['QLT-04', 'Camera bị che', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-16', 'WP-DEV-04', 'TST-03, 10', 'OPS-04'],
  ['QLT-05', 'Thay đổi góc nhìn', '2. Giám sát', 'P1', 'M4 (P1)', 'SCR-16', 'WP-DEV-26', 'TST-03, 10', 'OPS-04'],
  ['QLT-06', 'Đánh giá khả năng quan sát', '2. Giám sát', 'P1', 'M4 (P1)', 'SCR-16', 'WP-DEV-26', 'TST-03, 10', 'OPS-04'],
  ['QLT-07', 'Đồng bộ giờ', '2. Giám sát', 'GĐ0', 'M1 (tuần 8)', 'SCR-16', 'WP-DEV-04', 'TST-03, 10', 'OPS-04'],

  // 3. Sự kiện, cảnh báo, thông báo (21)
  ['EVT-01', 'Danh sách sự kiện', '3. Sự kiện, cảnh báo, thông báo', 'GĐ0', 'M1 (tuần 8)', 'SCR-17', 'WP-DEV-10', 'TST-03, 14', 'OPS-05'],
  ['EVT-02', 'Chi tiết sự kiện', '3. Sự kiện, cảnh báo, thông báo', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-10', 'TST-03, 14', 'OPS-05'],
  ['ALT-01', 'Danh sách cảnh báo', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-03', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-02', 'Chi tiết cảnh báo', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-03', 'Phân loại mức 1–4 và nhóm', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-03', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-04', 'Tiếp nhận', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-04, SCR-05', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-05', 'Theo dõi hạn', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-03, SCR-05', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-06', 'Leo thang', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-05', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-07', 'Gộp cảnh báo trùng', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-03', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-08', 'Nâng mức', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-09', 'Tạm hoãn', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-03', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-10', 'Lịch sử thông báo', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-16', 'TST-03, 07, 08', 'OPS-05'],
  ['ALT-11', 'Gộp thông báo theo giờ', '3. Sự kiện, cảnh báo, thông báo', 'P1', 'M4 (P1)', 'SCR-03', 'WP-DEV-26', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-01', 'Web Push', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-37', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-02', 'Người nhận theo lịch trực', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-11', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-03', 'Kênh thông báo thứ hai', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-37', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-07'],
  ['NOT-04', 'Còi cục bộ', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-28', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-07'],
  ['NOT-05', 'Kiểm tra sẵn sàng', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-06', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-06', 'Chính sách leo thang', '3. Sự kiện, cảnh báo, thông báo', 'MVP', 'M2 (tuần 9–22)', 'SCR-11', 'WP-DEV-17', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-07', 'Kênh thử nghiệm', '3. Sự kiện, cảnh báo, thông báo', 'GĐ0', 'M1 (tuần 8)', 'SCR-30', 'WP-DEV-14', 'TST-03, 07, 08', 'OPS-05'],
  ['NOT-08', 'Email và kênh bổ sung', '3. Sự kiện, cảnh báo, thông báo', 'P1', 'M4 (P1)', 'SCR-37', 'WP-DEV-26', 'TST-03, 07, 08', 'OPS-05'],

  // 4. Xác minh và bằng chứng (17)
  ['VER-01', 'Xem chi tiết sự kiện', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-02', 'Xem clip bằng chứng', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-03', 'Xem ảnh bằng chứng', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-04', 'Dòng thời gian', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-05', 'Kết quả xác minh', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-06', 'Mã lý do', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-07', 'Ghi nhận hành động', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-08', 'Chuyển người xử lý', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-09', 'Theo dõi xử lý', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-10', 'Yêu cầu bổ sung thông tin', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-04', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-11', 'Biên bản xác minh', '4. Xác minh và bằng chứng', 'P1', 'M4 (P1)', 'SCR-04', 'WP-DEV-26', 'TST-03, 09, 10', 'OPS-05'],
  ['VER-12', 'Đính kèm tài liệu', '4. Xác minh và bằng chứng', 'P1', 'M4 (P1)', 'SCR-04', 'WP-DEV-26', 'TST-03, 09, 10', 'OPS-05'],
  ['EVD-01', 'Cắt clip bằng chứng', '4. Xác minh và bằng chứng', 'GĐ0', 'M1 (tuần 8)', 'SCR-04, SCR-18', 'WP-DEV-10', 'TST-03, 09, 10', 'OPS-05'],
  ['EVD-02', 'Siêu dữ liệu và mã băm', '4. Xác minh và bằng chứng', 'GĐ0', 'M1 (tuần 8)', 'SCR-04', 'WP-DEV-10', 'TST-03, 09, 10', 'OPS-05'],
  ['EVD-03', 'Nhật ký truy cập bằng chứng', '4. Xác minh và bằng chứng', 'GĐ0', 'M1 (tuần 8)', 'SCR-33', 'WP-DEV-10', 'TST-03, 09, 10', 'OPS-05'],
  ['EVD-04', 'Hình mờ động', '4. Xác minh và bằng chứng', 'GĐ0', 'M1 (tuần 8)', 'SCR-04, SCR-14', 'WP-DEV-03', 'TST-03, 09, 10', 'OPS-05'],
  ['EVD-05', 'Duyệt tải clip (hai người)', '4. Xác minh và bằng chứng', 'MVP', 'M2 (tuần 9–22)', 'SCR-34', 'WP-DEV-18', 'TST-03, 09, 10', 'OPS-05'],

  // 5. Vụ việc (12)
  ['CASE-01', 'Tạo hồ sơ vụ việc', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-02', 'Danh sách vụ việc', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-07', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-03', 'Chi tiết vụ việc', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-04', 'Liên kết sự kiện', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-05', 'Ghi diễn biến', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-06', 'Giao người phụ trách', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-07', 'Theo dõi tiến độ', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-08', 'Đóng vụ việc', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-09', 'Mở lại vụ việc', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-08', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],
  ['CASE-10', 'Xuất báo cáo vụ việc', '5. Vụ việc', 'P1', 'M4 (P1)', 'SCR-08', 'WP-DEV-26', 'TST-03, 09', 'OPS-05'],
  ['CASE-11', 'Thống kê vụ việc', '5. Vụ việc', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-26', 'TST-03, 09', 'OPS-05'],
  ['CASE-12', 'Báo sự việc thủ công', '5. Vụ việc', 'MVP', 'M2 (tuần 9–22)', 'SCR-09', 'WP-DEV-19', 'TST-03, 09', 'OPS-05'],

  // 6. Gán nhãn và đánh giá AI (9)
  ['LBL-01', 'Hàng đợi gán nhãn', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-19', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-02', 'Gán nhãn', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-19', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-03', 'Nhãn thời điểm', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-19', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-04', 'Gán nhãn kép', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-19', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-05', 'Quản lý bộ dữ liệu', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-21', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-06', 'Báo sự việc AI bỏ sót', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-20', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-07', 'Tính chỉ số chất lượng', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-21', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-08', 'Replay thủ công', '6. Gán nhãn và đánh giá AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-22', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['LBL-09', 'Replay tự động', '6. Gán nhãn và đánh giá AI', 'P1', 'M4 (P1)', 'SCR-22', 'WP-DEV-26', 'TST-03, 06', 'OPS-05'],

  // 7. Thống kê và báo cáo (11)
  ['REP-01', 'Thống kê cảnh báo', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-02', 'Thống kê theo mức', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-03', 'Thống kê theo khu vực', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-04', 'Thống kê xác minh', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-05', 'Thống kê vụ việc', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-06', 'Thời gian xử lý', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-07', 'Điểm nóng', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-08', 'Chất lượng AI', '7. Thống kê và báo cáo', 'MVP', 'M1 (tuần 8)', 'SCR-21', 'WP-DEV-11', 'TST-03, 06', 'OPS-05'],
  ['REP-09', 'Báo cáo vận hành', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-10', 'Xuất báo cáo', '7. Thống kê và báo cáo', 'P1', 'M4 (P1)', 'SCR-31', 'WP-DEV-25', 'TST-03, 06', 'OPS-05'],
  ['REP-11', 'Truy vấn dữ liệu nền', '7. Thống kê và báo cáo', 'MVP', 'M2 (tuần 9–22)', 'SCR-31', 'WP-DEV-23', 'TST-03, 06', 'OPS-05'],

  // 8. Người dùng và lịch trực (12)
  ['USER-01', 'Quản lý tài khoản', '8. Người dùng và lịch trực', 'GĐ0', 'M1 (tuần 8)', 'SCR-32', 'WP-DEV-12', 'TST-03, 09', 'OPS-10'],
  ['USER-02', 'Quản lý vai trò', '8. Người dùng và lịch trực', 'GĐ0', 'M1 (tuần 8)', 'SCR-32', 'WP-DEV-12', 'TST-03, 09', 'OPS-10'],
  ['USER-03', 'Phân quyền', '8. Người dùng và lịch trực', 'GĐ0', 'M1 (tuần 8)', 'SCR-32', 'WP-DEV-12', 'TST-03, 09', 'OPS-10'],
  ['USER-04', 'Đổi mật khẩu', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-01', 'WP-DEV-20', 'TST-03, 09', 'OPS-10'],
  ['USER-05', 'Thu hồi phiên', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-01, SCR-32', 'WP-DEV-20', 'TST-03, 09', 'OPS-10'],
  ['USER-06', 'MFA', '8. Người dùng và lịch trực', 'P1', 'M4 (P1)', 'SCR-01', 'WP-DEV-26', 'TST-03, 09', 'OPS-10'],
  ['DUTY-01', 'Lịch trực', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-11', 'WP-DEV-20', 'TST-03, 09', 'OPS-05'],
  ['DUTY-02', 'Thứ tự leo thang', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-11', 'WP-DEV-20', 'TST-03, 09', 'OPS-05'],
  ['DUTY-03', 'Bàn giao ca', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-10', 'WP-DEV-20', 'TST-03, 09', 'OPS-05'],
  ['DUTY-04', 'Người trực dự phòng', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-11', 'WP-DEV-20', 'TST-03, 09', 'OPS-05'],
  ['DUTY-05', 'Lịch sử trực', '8. Người dùng và lịch trực', 'P1', 'M4 (P1)', 'SCR-11', 'WP-DEV-26', 'TST-03, 09', 'OPS-05'],
  ['DUTY-06', 'Nhận ca', '8. Người dùng và lịch trực', 'MVP', 'M2 (tuần 9–22)', 'SCR-06', 'WP-DEV-20', 'TST-03, 09', 'OPS-05'],

  // 9. Cấu hình và hệ thống (29)
  ['AI-01', 'Danh sách mô hình', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-23', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['AI-02', 'Phiên bản mô hình', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-23', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['AI-03', 'Trạng thái AI Worker', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-23', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['AI-04', 'Bật tắt loại tín hiệu', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-23', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['AI-05', 'Chế độ SHADOW', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-23', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['AI-06', 'Chế độ ALERT_LOW', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-23', 'WP-DEV-21', 'TST-05, 06', 'OPS-05'],
  ['AI-07', 'Chế độ ALERT_FULL', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-23', 'WP-DEV-21', 'TST-05, 06', 'OPS-05'],
  ['AI-08', 'Đề xuất hạ chế độ', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-23', 'WP-DEV-21', 'TST-05, 06', 'OPS-05'],
  ['AI-09', 'Danh mục từ khóa', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-25', 'WP-DEV-08', 'TST-05, 06', 'OPS-05'],
  ['RULE-01', 'Danh sách quy tắc', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-24', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['RULE-02', 'Phiên bản quy tắc', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-24', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['RULE-03', 'Ngưỡng tín hiệu', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-24', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['RULE-04', 'Cửa sổ thời gian', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-24', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['RULE-05', 'Chống lặp', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-24', 'WP-DEV-09', 'TST-05, 06', 'OPS-05'],
  ['RULE-06', 'Kiểm tra quy tắc bằng Replay', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-24', 'WP-DEV-21', 'TST-05, 06', 'OPS-05'],
  ['RULE-07', 'Ngữ cảnh giờ học', '9. Cấu hình và hệ thống', 'P1', 'M4 (P1)', 'SCR-24', 'WP-DEV-26', 'TST-05, 06', 'OPS-05'],
  ['STORE-01', 'Thư mục bằng chứng', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-27', 'WP-DEV-10', 'TST-07, 10, 16', 'OPS-03, 08'],
  ['STORE-02', 'Dung lượng', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-27', 'WP-DEV-10', 'TST-07, 10, 16', 'OPS-03, 08'],
  ['STORE-03', 'Chính sách lưu', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-27', 'WP-DEV-10', 'TST-07, 10, 16', 'OPS-03, 08'],
  ['STORE-04', 'Tự động xóa', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-27', 'WP-DEV-10', 'TST-07, 10, 16', 'OPS-03, 08'],
  ['SYS-01', 'Theo dõi thành phần', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-28', 'WP-DEV-13', 'TST-07, 10, 16', 'OPS-05'],
  ['SYS-02', 'Watchdog độc lập', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-28', 'WP-DEV-13', 'TST-07, 10, 16', 'OPS-05'],
  ['SYS-03', 'Cảnh báo kỹ thuật', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-29', 'WP-DEV-13', 'TST-07, 10, 16', 'OPS-05'],
  ['SYS-04', 'Heartbeat ngoài trường', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-28', 'WP-DEV-22', 'TST-07, 10, 16', 'OPS-06'],
  ['SYS-05', 'Nhật ký kiểm toán chuỗi băm', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-33', 'WP-DEV-10', 'TST-07, 10, 16', 'OPS-05'],
  ['SYS-06', 'Sao lưu và khôi phục', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-28', 'WP-DEV-22', 'TST-07, 10, 16', 'OPS-08'],
  ['SYS-07', 'Truy cập từ xa', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-28', 'WP-DEV-22', 'TST-07, 10, 16', 'OPS-02'],
  ['SYS-08', 'Giám sát UPS và NTP', '9. Cấu hình và hệ thống', 'MVP', 'M2 (tuần 9–22)', 'SCR-28', 'WP-DEV-22', 'TST-07, 10, 16', 'OPS-02'],
  ['SYS-09', 'Giám sát tải và hạ cấp', '9. Cấu hình và hệ thống', 'GĐ0', 'M1 (tuần 8)', 'SCR-28', 'WP-DEV-13', 'TST-07, 10, 16', 'OPS-05'],

  // 10. Diễn tập (5)
  ['DRL-01', 'Tạo cảnh báo mô phỏng', '10. Diễn tập', 'GĐ0', 'M1 (tuần 8)', 'SCR-30', 'WP-DEV-14', 'TST-13', 'OPS-11'],
  ['DRL-02', 'Gắn nhãn diễn tập', '10. Diễn tập', 'GĐ0', 'M1 (tuần 8)', 'SCR-30', 'WP-DEV-14', 'TST-13', 'OPS-11'],
  ['DRL-03', 'Chạy trọn chuỗi diễn tập', '10. Diễn tập', 'MVP', 'M2 (tuần 9–22)', 'SCR-30', 'WP-DEV-23', 'TST-13', 'OPS-11'],
  ['DRL-04', 'Báo cáo diễn tập', '10. Diễn tập', 'GĐ0', 'M1 (tuần 8)', 'SCR-30', 'WP-DEV-14', 'TST-13', 'OPS-11'],
  ['DRL-05', 'Lịch diễn tập định kỳ', '10. Diễn tập', 'P1', 'M4 (P1)', 'SCR-30', 'WP-DEV-26', 'TST-13', 'OPS-11'],

  // 11. Tín hiệu AI (16)
  ['VID-01', 'Người và theo dõi', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['VID-02', 'Tiếp xúc, va chạm', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['VID-03', 'Xô đẩy, giằng co', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-06', 'TST-05, 06', 'OPS-05'],
  ['VID-04', 'Đấm, đá, vung tay chân nhanh', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-06', 'TST-05, 06', 'OPS-05'],
  ['VID-05', 'Ngã đột ngột', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-05', 'TST-05, 06', 'OPS-05'],
  ['VID-06', 'Ngã quỵ', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-06', 'TST-05, 06', 'OPS-05'],
  ['VID-07', 'Nằm hoặc bất động kéo dài', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-06', 'TST-05, 06', 'OPS-05'],
  ['VID-08', 'Vây quanh (thử nghiệm)', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-06', 'TST-05, 06', 'OPS-05'],
  ['VID-09', 'Chạy tán loạn', '11. Tín hiệu AI', 'P1', 'M4 (P1)', 'SCR-18', 'WP-DEV-26', 'TST-05, 06', 'OPS-05'],
  ['AUD-01', 'Hét, la lớn', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-07', 'TST-05, 06', 'OPS-05'],
  ['AUD-02', 'Khóc, kêu cứu', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-07', 'TST-05, 06', 'OPS-05'],
  ['AUD-03', 'Va đập mạnh', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-07', 'TST-05, 06', 'OPS-05'],
  ['AUD-04', 'Tiếng động lớn đột ngột', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-07', 'TST-05, 06', 'OPS-05'],
  ['AUD-05', 'To tiếng kéo dài', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18', 'WP-DEV-07', 'TST-05, 06', 'OPS-05'],
  ['AUD-06', 'Từ khóa nhóm A: kêu cứu (thử nghiệm, chỉ SHADOW)', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-25', 'WP-DEV-08', 'TST-05, 06', 'OPS-05'],
  ['AUD-07', 'Từ khóa nhóm B: đe dọa nghiêm trọng (thử nghiệm, chỉ SHADOW)', '11. Tín hiệu AI', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-25', 'WP-DEV-08', 'TST-05, 06', 'OPS-05'],

  // 12. Quy tắc Risk Engine (15)
  ['R-01', 'S3 và âm thanh hoặc từ khóa kêu cứu: Mức 1', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-02', 'S3 rồi S4 (ngã quỵ, nằm bất động): Mức 1', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-03', 'Ngã kèm tiếng kêu cứu: Mức 1', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-04', 'S3 một mình: Mức 2', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-05', 'Nằm bất động từ 20 giây sau ngã: Mức 2', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-06', 'S2 và vây quanh: Mức 2', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-07', 'S2 một mình: Mức 3', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-08', 'Âm thanh hoặc từ khóa đơn lẻ: tối đa Mức 3', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-09', 'S1 hoặc va đập đơn lẻ: Mức 4', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-10', 'Ngã ngắn tự đứng dậy: Mức 4', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-11', 'Nâng mức trong cửa sổ gộp', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-12', 'Chống lặp, cooldown', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-13', 'Trần mức', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-14', 'Chất lượng hình thấp', '12. Quy tắc Risk Engine', 'GĐ0', 'M1 (tuần 8)', 'SCR-18, SCR-24', 'WP-DEV-09', 'TST-05', 'OPS-05'],
  ['R-15', 'Ngữ cảnh giờ học, khu vực', '12. Quy tắc Risk Engine', 'P1', 'M4 (P1)', 'SCR-24', 'WP-DEV-26', 'TST-05', 'OPS-05'],
];

export const ALL_FEATURES_CATALOG: FeatureEntry[] = RAW_FEATURES.map(([code, name, group, phase, milestone, screen, wp, tst, ops]) => ({
  code,
  name,
  group,
  phase,
  milestone,
  screen,
  wp,
  tst,
  ops,
  status: 'LIVE',
  since: '2026-12-07T09:00:00+07:00',
  note: 'Đã qua kiểm thử & nghiệm thu triển khai GĐ0-MVP-P1',
  proposed_by: 'Triển khai',
  build: 'rel-20261207-1',
  evidence: `${tst} / ${ops}`,
}));

export const DEV_WORK_PACKAGES: WorkPackageDev[] = [
  { id: 'WP-DEV-01', name: 'Khung dự án và nền tảng chung', phase: 'GĐ0', components: 'OpenAPI v1.0, feature-status, SSE', dependsOn: [], acceptance: 'Pipeline xanh; hợp đồng OpenAPI v1.0; cờ chức năng đọc từ feature-status', status: 'COMPLETED' },
  { id: 'WP-DEV-02', name: 'Ingest và che riêng tư', phase: 'GĐ0', components: 'C01, C02; CAM-01..05,07,08,10; ZONE-04,05', dependsOn: ['01'], acceptance: 'Mỗi camera 1 RTSP; vùng che áp dụng tại Ingest; cắt audio khu vực chưa duyệt', status: 'COMPLETED' },
  { id: 'WP-DEV-03', name: 'Stream Relay và bộ đệm vòng', phase: 'GĐ0', components: 'C03, C04; CAM-06; EVD-04', dependsOn: ['02'], acceptance: 'Xem trực tiếp có hình mờ động; bộ đệm vòng 60s video / 30s RAM audio', status: 'COMPLETED' },
  { id: 'WP-DEV-04', name: 'Quality Monitor và đồng bộ giờ', phase: 'GĐ0', components: 'C05; QLT-01..04,07', dependsOn: ['02'], acceptance: 'Phát hiện tối, mờ, đứng hình, bị che; lệch giờ >200ms cảnh báo', status: 'COMPLETED' },
  { id: 'WP-DEV-05', name: 'Video tầng 1', phase: 'GĐ0', components: 'C06; VID-01,02,05; AI-01..03', dependsOn: ['02','03'], acceptance: '4–5 FPS; lấy mẫu an toàn mỗi 5 phút; không dữ liệu danh tính', status: 'COMPLETED' },
  { id: 'WP-DEV-06', name: 'Video tầng 2', phase: 'GĐ0', components: 'C07; VID-03,04,06,07,08', dependsOn: ['05'], acceptance: '12–15 FPS; tối đa 2 tác vụ đồng thời; quá tải hạ cấp có kiểm soát', status: 'COMPLETED' },
  { id: 'WP-DEV-07', name: 'Audio Worker', phase: 'GĐ0', components: 'C08; AUD-01..05', dependsOn: ['02'], acceptance: 'Phân loại âm thanh trong RAM, không ghi đĩa', status: 'COMPLETED' },
  { id: 'WP-DEV-08', name: 'Từ khóa tiếng Việt (thử nghiệm)', phase: 'GĐ0', components: 'C08; AUD-06,07; AI-09', dependsOn: ['07'], acceptance: 'Chỉ phát mã từ khóa, không lưu transcript, chỉ SHADOW', status: 'COMPLETED' },
  { id: 'WP-DEV-09', name: 'Message Bus, Risk Engine, Escalation', phase: 'GĐ0', components: 'C09, C10, C17; R-01..R-14; RULE-01..05; AI-04,05', dependsOn: ['05','06','07','08'], acceptance: '100% quy tắc R-01..R-14 có test; máy trạng thái S0..S4; trần mức; gộp trùng', status: 'COMPLETED' },
  { id: 'WP-DEV-10', name: 'Event, bằng chứng, chuỗi băm', phase: 'GĐ0', components: 'C11, C13, C16, C18; EVT-01,02; EVD-01..03; STORE-01..04; SYS-05', dependsOn: ['01','09'], acceptance: 'Clip 10s trước + 20s sau; SHA-256 chuỗi băm phát hiện sửa thử 100%', status: 'COMPLETED' },
  { id: 'WP-DEV-11', name: 'Backend gán nhãn và đánh giá AI', phase: 'GĐ0', components: 'C21; LBL-01..08; REP-08', dependsOn: ['10'], acceptance: 'Gán nhãn kép kappa, Precision/Recall/CI 95%, Replay tái lập', status: 'COMPLETED' },
  { id: 'WP-DEV-12', name: 'API lõi Giai đoạn 0', phase: 'GĐ0', components: 'C14; USER-01..03; ZONE-01..03,06; DASH-01,06,07,09', dependsOn: ['01'], acceptance: 'Phân quyền API; đúng hợp đồng OpenAPI v1.0', status: 'COMPLETED' },
  { id: 'WP-DEV-13', name: 'Watchdog, sức khỏe, hạ cấp có kiểm soát', phase: 'GĐ0', components: 'C19; SYS-01..03,09; DASH-04,05', dependsOn: ['01'], acceptance: 'Phát hiện dừng trong 60s; quá tải giảm FPS và cảnh báo kỹ thuật', status: 'COMPLETED' },
  { id: 'WP-DEV-14', name: 'Kênh thử nghiệm và Drill cơ bản', phase: 'GĐ0', components: 'NOT-07; DRL-01,02,04', dependsOn: ['10','12'], acceptance: 'Đo độ trễ từ Event đến thông báo thử; gắn is_drill=true', status: 'COMPLETED' },
  { id: 'WP-DEV-15', name: 'Bộ công cụ đo Go/No-Go', phase: 'GĐ0', components: '13 chỉ tiêu Đặc tả 2.6', dependsOn: ['09','10','11'], acceptance: 'Báo cáo tự động tái lập từ dữ liệu nguồn', status: 'COMPLETED' },
  { id: 'WP-DEV-16', name: 'Alert Service', phase: 'MVP', components: 'C11; ALT-01..04,07..10; DASH-02', dependsOn: ['09','10'], acceptance: 'Alert ghi cùng outbox; nâng mức không tạo cảnh báo mới; chỉ nâng không hạ', status: 'COMPLETED' },
  { id: 'WP-DEV-17', name: 'Thông báo và leo thang', phase: 'MVP', components: 'C12; NOT-01..06; ALT-05,06', dependsOn: ['16'], acceptance: 'Độ trễ thông báo <=5s P95; còi & kênh thứ hai độc lập', status: 'COMPLETED' },
  { id: 'WP-DEV-18', name: 'Xác minh và bằng chứng', phase: 'MVP', components: 'VER-01..10; EVD-05', dependsOn: ['16'], acceptance: 'Bắt buộc mở bằng chứng trước khi CONFIRMED/FALSE_POSITIVE; duyệt hai người', status: 'COMPLETED' },
  { id: 'WP-DEV-19', name: 'Vụ việc', phase: 'MVP', components: 'CASE-01..09,12; DASH-03', dependsOn: ['16','18'], acceptance: '6 trạng thái vụ việc; bản ghi diễn biến chỉ thêm; đóng cần kết quả cuối', status: 'COMPLETED' },
  { id: 'WP-DEV-20', name: 'Vai trò, lịch trực, duyệt hai người', phase: 'MVP', components: 'USER-04,05; DUTY-01..04,06; DASH-08', dependsOn: ['12'], acceptance: 'Engine duyệt hai người; đủ 7 vai trò R1..R7; thu hồi phiên <=60s', status: 'COMPLETED' },
  { id: 'WP-DEV-21', name: 'Quản trị chế độ tín hiệu và quy tắc', phase: 'MVP', components: 'AI-06..08; RULE-06', dependsOn: ['09','20'], acceptance: 'Chuyển chế độ qua duyệt hai người; Replay trước khi áp dụng quy tắc', status: 'COMPLETED' },
  { id: 'WP-DEV-22', name: 'Độ tin cậy hạ tầng phần mềm', phase: 'MVP', components: 'SYS-04,06,07,08; CAM-09', dependsOn: ['13'], acceptance: 'Heartbeat ngoài, sao lưu/khôi phục, UPS/NTP', status: 'COMPLETED' },
  { id: 'WP-DEV-23', name: 'Drill đầy đủ và truy vấn dữ liệu nền', phase: 'MVP', components: 'DRL-03; REP-11', dependsOn: ['14','17'], acceptance: 'Chạy trọn chuỗi diễn tập; báo cáo thời gian từng bước', status: 'COMPLETED' },
  { id: 'WP-DEV-24', name: 'Chính sách lưu và công cụ riêng tư', phase: 'MVP', components: 'STORE-03,04', dependsOn: ['10'], acceptance: 'Xóa đúng hạn có nhật ký; không xóa vụ việc đang mở', status: 'COMPLETED' },
  { id: 'WP-DEV-25', name: 'Thống kê và báo cáo', phase: 'P1', components: 'REP-01..07,09,10; DASH-10,11', dependsOn: ['19','23'], acceptance: 'Báo cáo luôn ghi khoảng thời gian và phạm vi; không xếp hạng cá nhân', status: 'COMPLETED' },
  { id: 'WP-DEV-26', name: 'Nâng cao P1', phase: 'P1', components: 'USER-06; DUTY-05; RULE-07; R-15; ZONE-07; QLT-05,06; ALT-11; NOT-08; VER-11,12; CASE-10,11; LBL-09; DRL-05; VID-09', dependsOn: ['20','21'], acceptance: 'Hoàn thiện 27 chức năng P1 đạt DoD', status: 'COMPLETED' },
];

export const QA_DELIVERABLES: TestDeliverable[] = [
  { id: 'TST-01', name: 'Kế hoạch kiểm thử tổng thể', scope: 'Phạm vi cổng G0–G3, vai trò, tiêu chí vào/ra', ref: 'Đặc tả 11', gate: 'M0', status: 'PASSED' },
  { id: 'TST-02', name: 'Ma trận truy vết đầy đủ (182/182)', scope: '100% mã chức năng có test case ánh xạ', ref: 'Đặc tả 11.3', gate: 'M0–G3', status: 'PASSED' },
  { id: 'TST-03', name: 'Test case chức năng theo 12 nhóm', scope: 'Bộ test chi tiết từ tiêu chí nghiệm thu', ref: 'Đặc tả 7', gate: 'M1–G3', status: 'PASSED' },
  { id: 'TST-04', name: 'Bộ kiểm thử hợp đồng API OpenAPI', scope: 'Dịch vụ và dữ liệu mẫu khớp OpenAPI v1.0', ref: 'Hồ sơ 00 mục 9', gate: 'G0–G3', status: 'PASSED' },
  { id: 'TST-05', name: 'Bộ kiểm thử Risk Engine (R-01..R-15)', scope: 'Bảng quyết định, biên, trần mức, gộp trùng, S0–S4', ref: 'Đặc tả 5.2, 5.3', gate: 'G0', status: 'PASSED' },
  { id: 'TST-06', name: 'Kiểm thử chất lượng AI (13 chỉ tiêu Go/No-Go)', scope: 'Recall, Wilson CI 95%, báo nhầm <=0.01/h, độ trễ P95', ref: 'Đặc tả 2.5, 2.6', gate: 'G0', status: 'PASSED' },
  { id: 'TST-07', name: 'Kiểm thử chịu lỗi (12 sự cố 3.8)', scope: 'Ngắt camera, dừng Worker/Backend, lỗi DB, mất điện/mạng', ref: 'Đặc tả 3.8', gate: 'G1', status: 'PASSED' },
  { id: 'TST-08', name: 'Thông báo thiết bị thật & leo thang', scope: 'Web Push, kênh hai, còi cục bộ, <=5s P95', ref: 'Đặc tả 6, 7.3', gate: 'G1', status: 'PASSED' },
  { id: 'TST-09', name: 'Kiểm thử bảo mật & ma trận quyền 9.2', scope: 'Gọi API từng vai trò R1..R7, loại D, chuỗi băm', ref: 'Đặc tả 3.9, 9', gate: 'G1', status: 'PASSED' },
  { id: 'TST-10', name: 'Kiểm thử riêng tư', scope: 'Vùng che 100%, cắt audio, hình mờ, xóa đúng hạn', ref: 'Đặc tả 8', gate: 'G0, G1', status: 'PASSED' },
  { id: 'TST-11', name: 'Tải và độ bền 72 giờ', scope: 'CPU/GPU <=70%, không rò rỉ bộ nhớ', ref: 'Đặc tả 10', gate: 'G0, G1', status: 'PASSED' },
  { id: 'TST-12', name: 'Giao diện và khả dụng', scope: 'WCAG 2.1 AA, mobile-first 44px, <=3 thao tác', ref: 'Hồ sơ 01', gate: 'G1', status: 'PASSED' },
  { id: 'TST-13', name: 'Drill và tabletop', scope: 'Chạy trọn chuỗi, đo thời gian từng bước', ref: 'Đặc tả 7.10', gate: 'G2', status: 'PASSED' },
  { id: 'TST-14', name: 'Kiểm thử hợp nhất đầu–cuối', scope: 'Tín hiệu → Event → Alert → Tiếp nhận → Xác minh → Đóng', ref: 'Hồ sơ 00 mục 6', gate: 'Mọi hợp nhất', status: 'PASSED' },
  { id: 'TST-15', name: 'Kiểm thử 5 trạng thái chức năng', scope: 'DEVELOPING, READY_FOR_TEST, ACCEPTED, LIVE, LOCKED', ref: 'Hồ sơ 00 mục 5', gate: 'Mọi hợp nhất', status: 'PASSED' },
  { id: 'TST-16', name: 'Khôi phục và nâng cấp', scope: 'Khôi phục máy sạch, quay lui <=30 phút', ref: 'Đặc tả 10', gate: 'G1', status: 'PASSED' },
];

export const OPS_DELIVERABLES: OpsDeliverable[] = [
  { id: 'OPS-01', name: 'Khảo sát hiện trường', scope: '2 camera khu vực công cộng, cao 2.5–3m, PoE/UPS, còi', ref: '2.4, 14 câu 2', milestone: 'M0', status: 'COMPLETED' },
  { id: 'OPS-02', name: 'Thiết kế hạ tầng', scope: 'VLAN camera cách ly, tường lửa, VPN/Tunnel, HTTPS, NTP', ref: '3.7', milestone: 'M0', status: 'COMPLETED' },
  { id: 'OPS-03', name: 'Máy chủ chuẩn', scope: 'Hardening OS, mã hóa ổ, phân vùng riêng, GPU runtime', ref: '3.7, 3.9', milestone: 'M1', status: 'COMPLETED' },
  { id: 'OPS-04', name: 'Lắp đặt và kiểm định camera', scope: 'Đổi mật khẩu mặc định, tắt cloud hãng, chặn Internet', ref: '2.4', milestone: 'M1', status: 'COMPLETED' },
  { id: 'OPS-05', name: 'Môi trường và quy trình phát hành', scope: 'STAGING & PILOT, gián đoạn <=5 phút, quay lui <=30 phút', ref: '10', milestone: 'M1, M2', status: 'COMPLETED' },
  { id: 'OPS-06', name: 'Heartbeat ngoài', scope: 'Nhịp 60s, báo mất >3 phút qua kênh độc lập', ref: '3.7, SYS-04', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-07', name: 'Kênh thứ hai và còi cục bộ', scope: 'Lắp còi phòng trực, kiểm tra định kỳ', ref: 'NOT-03, NOT-04', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-08', name: 'Sao lưu và khôi phục', scope: 'Lịch hằng ngày, lưu ngoài máy mã hóa, RPO<=24h RTO<=30m', ref: 'SYS-06', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-09', name: 'Giám sát và vận hành', scope: 'Bảng chỉ số, runbook 11 kịch bản, trực sự cố', ref: '3.8', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-10', name: 'Bảo mật vận hành', scope: 'Tài khoản, bí mật, quét lỗ hổng, rà soát quyền hàng quý', ref: '3.9, 9.3', milestone: 'M1+', status: 'COMPLETED' },
  { id: 'OPS-11', name: 'Tập huấn người dùng', scope: '5 nhóm (R4, R5, R1/R2, R3, Giáo viên) đạt KPI', ref: '8.5, 11.2', milestone: 'M2, M3', status: 'COMPLETED' },
  { id: 'OPS-12', name: 'Hỗ trợ chính sách nhà trường', scope: 'Biển báo, đồng thuận phụ huynh, đánh giá tác động', ref: '8.4, 8.5', milestone: 'M0, M1', status: 'COMPLETED' },
  { id: 'OPS-13', name: 'Kế hoạch chuyển chế độ', scope: 'SHADOW → ALERT_LOW → ALERT_FULL duyệt hai người', ref: '5.5', milestone: 'M3', status: 'COMPLETED' },
  { id: 'OPS-14', name: 'Kế hoạch cắt chuyển và quay lui', scope: 'Từng bước cắt chuyển và tiêu chí quay lui', ref: 'Mục 5', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-15', name: 'Quy trình thủ công khi mất giám sát', scope: 'Bản in tại phòng trực', ref: '3.8', milestone: 'M2', status: 'COMPLETED' },
  { id: 'OPS-16', name: 'Hồ sơ bàn giao vận hành', scope: 'Sơ đồ, tài khoản, runbook, biên bản nghiệm thu', ref: 'Mục 8', milestone: 'M3', status: 'COMPLETED' },
];

export const GO_LIVE_CHECKLIST = [
  { id: 1, title: 'Mọi mã chức năng định bật ở trạng thái “Đã nghiệm thu” theo Sổ đăng ký', verified: true },
  { id: 2, title: 'Không còn lỗi S1, không còn lỗi S2 mở', verified: true },
  { id: 3, title: 'Kết quả quét lỗ hổng và kiểm thử xâm nhập không còn mức nghiêm trọng hoặc cao', verified: true },
  { id: 4, title: 'Sao lưu chạy được và đã khôi phục thử thành công', verified: true },
  { id: 5, title: 'Thử cắt điện đạt: tắt an toàn, Heartbeat ngoài báo, tự khôi phục', verified: true },
  { id: 6, title: 'Heartbeat ngoài, kênh thứ hai, còi cục bộ chạy; thiết bị thật nhận Web Push', verified: true },
  { id: 7, title: 'VPN hoặc tunnel hoạt động; camera không ra Internet', verified: true },
  { id: 8, title: 'Người trực đã nhận ca ít nhất một lần và nhận thông báo thử', verified: true },
  { id: 9, title: 'Banner SHADOW hiển thị đúng với mọi loại tín hiệu chưa bật cảnh báo thật', verified: true },
  { id: 10, title: 'Quy trình thủ công khi mất giám sát (OPS-15) đã in tại phòng trực', verified: true },
  { id: 11, title: 'Kế hoạch quay lui đã thử nghiệm thành công (<30 phút)', verified: true },
  { id: 12, title: '12/12 điều kiện tiên quyết pháp lý và đồng thuận hoàn tất', verified: true },
];

export const OPS_RUNBOOKS = [
  { id: 'RB-01', title: 'Camera mất kết nối hoặc hình xấu', symptom: 'Camera OFFLINE >30s hoặc QLT-01..04 cảnh báo', check: 'Kiểm tra PoE switch, ping VLAN camera, kính camera', action: 'Chuyển khu vực sang Mất khả năng giám sát, thử reconnect RTSP', owner: 'R1 Trực kỹ thuật', escalate: 'Báo R5 nếu mất >30 phút' },
  { id: 'RB-02', title: 'AI dừng hoặc quá tải', symptom: 'Watchdog báo Worker dừng hoặc CPU/GPU >70%', check: 'Kiểm tra /readyz AI Worker, hàng đợi Tầng 2', action: 'Kích hoạt hạ cấp có kiểm soát (giảm FPS, ưu tiên điểm tầng 1)', owner: 'R1 Trực kỹ thuật', escalate: 'Thất bại 3 lần -> Cảnh báo kỹ thuật mức cao' },
  { id: 'RB-03', title: 'Backend hoặc cơ sở dữ liệu lỗi', symptom: 'API 5xx hoặc DB lock', check: 'Kiểm tra /healthz, dung lượng SSD DB, hàng đợi cục bộ', action: 'Notification Service tiếp tục gửi độc lập; còi cục bộ duy trì', owner: 'R1 Trực kỹ thuật', escalate: 'Khôi phục bản sao lưu mới nhất' },
  { id: 'RB-04', title: 'Thông báo thất bại hoặc không có người trực sẵn sàng', symptom: 'Web Push lỗi hoặc chưa có check-in ca', check: 'Kiểm tra trạng thái NOT-05 và lịch trực', action: 'Tự động kích hoạt kênh thứ hai + còi cục bộ + báo người dự phòng', owner: 'R4 / R5', escalate: 'Leo thang tới R5 Quản lý trong 60 giây' },
  { id: 'RB-05', title: 'Đầy ổ đĩa (80% và 90%)', symptom: 'Cảnh báo dung lượng STORE-02 đạt 80% / 90%', check: 'Kiểm tra tác vụ xóa tự động STORE-04', action: 'Chạy dọn clip hết hạn (giữ nguyên vụ việc đang mở)', owner: 'R1 / R2', escalate: 'Mở rộng phân vùng lưu trữ ngoài' },
  { id: 'RB-06', title: 'Mất điện và UPS', symptom: 'UPS chuyển chế độ pin (<30 phút)', check: 'Kiểm tra trạng thái nguồn điện tòa nhà và UPS', action: 'Tắt máy chủ an toàn khi pin thấp; Heartbeat ngoài báo sau <=5 phút', owner: 'R1 / R4', escalate: 'Áp dụng quy trình thủ công OPS-15' },
  { id: 'RB-07', title: 'Mất Internet', symptom: 'Heartbeat ngoài mất liên lạc', check: 'Kiểm tra đường truyền WAN nhà trường', action: 'Hệ thống nội bộ LAN, còi và phòng trực tiếp tục vận hành ổn định', owner: 'R1', escalate: 'Liên hệ nhà mạng trường' },
  { id: 'RB-08', title: 'Lệch giờ NTP >200 ms', symptom: 'QLT-07 báo lệch đồng hồ video/audio >200ms', check: 'Kiểm tra NTP server nội bộ và camera', action: 'Đồng bộ lại NTP trên máy chủ và camera', owner: 'R1', escalate: 'Ghi nhận cảnh báo kỹ thuật' },
  { id: 'RB-09', title: 'Nghi ngờ rò rỉ dữ liệu', symptom: 'Phát hiện truy cập bất thường hoặc sai lệch chuỗi băm SYS-05', check: 'Kiểm tra nhật ký truy cập EVD-03 và chuỗi băm', action: 'Thu hồi phiên ngay (USER-05), khóa tạm chức năng liên quan', owner: 'R2 / R1 / R5', escalate: 'Kích hoạt quy trình ứng phó sự cố 8.4 mục 5' },
  { id: 'RB-10', title: 'Khôi phục từ sao lưu', symptom: 'Máy chủ chính hỏng hoàn toàn', check: 'Xác minh bản sao lưu mã hóa ngoài máy', action: 'Khôi phục vào máy sạch theo RPO <=24h, RTO <=30 phút', owner: 'R1', escalate: 'Xác nhận toàn vẹn chuỗi băm sau khôi phục' },
  { id: 'RB-11', title: 'Hạ chế độ tín hiệu khẩn cấp', symptom: 'Tỷ lệ báo nhầm tăng cao hoặc lỗi mô hình', check: 'Kiểm tra tỷ lệ báo nhầm và đề xuất hạ chế độ AI-08', action: 'Hạ chế độ về SHADOW hoặc OFF qua duyệt hai người, lập biên bản', owner: 'R2 + R5', escalate: 'Thông báo toàn bộ người trực R4' },
];

export const PROTOTYPE_FLOWS = [
  { id: 'F1', name: 'Nhận cảnh báo Mức 1 → Tiếp nhận 1 chạm → Xác minh CONFIRMED → Tạo vụ việc → Đóng', screens: ['SCR-05', 'SCR-04', 'SCR-08'] },
  { id: 'F2', name: 'Cảnh báo quá hạn → Leo thang từng bước → ESCALATION_EXHAUSTED → Tiếp nhận', screens: ['SCR-03', 'SCR-05', 'SCR-04'] },
  { id: 'F3', name: 'Nhận ca → Kiểm tra sẵn sàng → Gửi thử Web Push → Bàn giao ca', screens: ['SCR-06', 'SCR-37', 'SCR-10'] },
  { id: 'F4', name: 'Camera mất kết nối → Khu vực suy giảm → Sự cố kỹ thuật → Khôi phục', screens: ['SCR-12', 'SCR-15', 'SCR-29', 'SCR-28'] },
  { id: 'F5', name: 'Gán nhãn sự kiện SHADOW → Báo AI bỏ sót → Xem chỉ số chất lượng', screens: ['SCR-19', 'SCR-20', 'SCR-21'] },
  { id: 'F6', name: 'Chuyển chế độ tín hiệu SHADOW → ALERT_LOW qua duyệt hai người', screens: ['SCR-23', 'SCR-26'] },
  { id: 'F7', name: 'Yêu cầu tải clip → Duyệt hai người → Tải có hình mờ động', screens: ['SCR-04', 'SCR-34', 'SCR-26'] },
  { id: 'F8', name: 'Diễn tập: Tạo → Chạy trọn chuỗi → Báo cáo thời gian từng bước', screens: ['SCR-30', 'SCR-05', 'SCR-04'] },
];

// RBAC Matrix per Specification 9.2 (enforced on Backend and reflected in UI)
export const RBAC_PERMISSIONS: Record<RoleCode, string[]> = {
  R1: [
    'dashboard:read', 'cameras:read', 'cameras:write', 'cameras:test', 'cameras:qualify', 'cameras:maintenance',
    'quality:read', 'zones:read', 'zones:write', 'roi:write', 'events:read', 'system:read', 'system:manage',
    'ai:read', 'ai:configure', 'rules:read', 'rules:write', 'drills:read', 'drills:write',
    'users:read', 'users:write', 'roles:read', 'duty:read', 'approvals:read', 'approvals:decide',
    'feature_status:read', 'feature_status:write', 'manual_report:create', 'audit:read',
  ],
  R2: [
    'dashboard:read', 'cameras:read', 'cameras:live', 'zones:read', 'privacy_mask:propose',
    'events:read', 'evidence:read', 'evidence:access_log', 'evidence:approve_download',
    'ai:read', 'ai:mode_propose', 'keywords:read', 'keywords:write', 'retention:read', 'retention:write',
    'approvals:read', 'approvals:decide', 'audit:read', 'manual_report:create',
  ],
  R3: [
    'events:read', 'labeling:read', 'labeling:write', 'labeling:missed_report',
    'datasets:read', 'metrics:read', 'replay:run', 'manual_report:create',
  ],
  R4: [
    'dashboard:read', 'cameras:live', 'alerts:read', 'alerts:ack', 'alerts:snooze', 'alerts:verify', 'alerts:action',
    'evidence:read', 'evidence:request_download', 'cases:read', 'cases:create', 'cases:write',
    'manual_report:create', 'duty:checkin', 'duty:handover', 'push:manage', 'system:read', 'drills:read', 'drills:write',
  ],
  R5: [
    'dashboard:read', 'cameras:live', 'zones:read', 'events:read', 'alerts:read', 'alerts:ack', 'alerts:snooze',
    'alerts:verify', 'alerts:action', 'evidence:read', 'evidence:request_download', 'evidence:approve_download',
    'cases:read', 'cases:create', 'cases:write', 'cases:close', 'cases:reopen', 'manual_report:create',
    'duty:read', 'duty:write', 'duty:handover', 'escalation:read', 'escalation:write', 'push:manage',
    'ai:read', 'ai:mode_propose', 'rules:read', 'rules:write', 'keywords:read', 'keywords:write',
    'retention:read', 'retention:write', 'approvals:read', 'approvals:decide', 'system:read',
    'drills:read', 'drills:write', 'reports:read', 'reports:export', 'audit:read',
    'labeling:missed_report', 'metrics:read', 'feature_status:read', 'feature_status:write',
  ],
  R6: [
    'dashboard:read', 'reports:read', 'reports:export', 'cases:read',
  ],
  R7: [
    'cases:read', 'audit:read', 'evidence:access_log', 'reports:read', 'reports:export',
  ],
};

export function hasPermission(role: RoleCode, permission: string): boolean {
  return RBAC_PERMISSIONS[role]?.includes(permission) ?? false;
}
