-- V233: name fixes in VN-2026-V2 (V228), made by FE-08 with the FE-01 owner's approval (Sơn, 2026-12-12).
-- Four names were stored in decomposed Unicode (NFD: the tone marks as separate characters), so they look right but
-- do not match a typed name or the carrier's address check; they are stored again in composed form (NFC). One name
-- started with a lower-case "xã". Only the name changes; codes, types and provinces stay as V228 set them.

UPDATE administrative_communes SET name = 'Xã Trung Giã'
WHERE directory_version = 'VN-2026-V2' AND code = '00385';

UPDATE administrative_communes SET name = 'Xã Đan Phượng'
WHERE directory_version = 'VN-2026-V2' AND code = '09784';

UPDATE administrative_communes SET name = 'Xã Hưng Đạo'
WHERE directory_version = 'VN-2026-V2' AND code = '09931';

UPDATE administrative_communes SET name = 'Đặc khu Hoàng Sa'
WHERE directory_version = 'VN-2026-V2' AND code = '20333';

UPDATE administrative_communes SET name = 'Xã Bắc Sơn'
WHERE directory_version = 'VN-2026-V2' AND code = '06325';
