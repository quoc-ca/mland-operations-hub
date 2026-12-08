import React, { useState } from 'react';
import { useT } from '../../../shared/i18n/I18nProvider';
import { useManagerRingModels } from '../application/useManagerRingModels';
import { RingModelImage } from './RingModelImage';

const CANONICAL_PACKAGE_CONTEXTS = [
  'PKG-COUPLE-SILVER',
  'PKG-SIGNATURE-BRASS',
  'PKG-SILVER-CLAY',
  'PKG-WAX-CASTING',
];

const MESSAGES = {
  vi: {
    title: 'Quản lý mẫu nhẫn gợi ý',
    subtitle: 'Tạo, chỉnh sửa (khóa theo phiên), kích hoạt hoặc xóa mẫu nhẫn thiết kế workshop.',
    loading: 'Đang tải danh sách mẫu nhẫn...',
    loadError: 'Không thể tải danh sách mẫu nhẫn.',
    retry: 'Tải lại',
    createNew: 'Thêm mẫu mới',
    createTitle: 'Tạo mẫu nhẫn mới',
    editTitle: 'Chỉnh sửa mẫu: {code}',
    modelCode: 'Mã mẫu (bất biến)',
    name: 'Tên mẫu nhẫn',
    packageReference: 'Gói áp dụng (tùy chọn)',
    materialReference: 'Mã chất liệu',
    shapeReference: 'Mã phom dáng',
    description: 'Mô tả',
    active: 'Hiển thị cho khách hàng (Active)',
    image: 'Ảnh mẫu nhẫn',
    uploading: 'Đang tải ảnh...',
    confirmEdit: 'Sửa mẫu',
    cancelEdit: 'Hủy chỉnh sửa',
    savePublish: 'Lưu & Xuất bản',
    createSubmit: 'Tạo mẫu',
    deleteBtn: 'Xóa vĩnh viễn',
    lockedBadge: 'Đang khóa sửa bởi {owner}',
    stalePackageBadge: 'Gói 003.2 đã ngừng phát hành',
    referencedHint: 'Đã có thiết kế của khách hàng tham chiếu',
    savedNotice: 'Thao tác mẫu nhẫn thành công.',
  },
  en: {
    title: 'Suggested Ring Models',
    subtitle: 'Create, edit (pessimistic lock), activate, or delete workshop suggested ring models.',
    loading: 'Loading suggested ring models...',
    loadError: 'Unable to load suggested ring models.',
    retry: 'Reload',
    createNew: 'New model',
    createTitle: 'Create Suggested Ring Model',
    editTitle: 'Edit Model: {code}',
    modelCode: 'Model Code (immutable)',
    name: 'Model Name',
    packageReference: 'Package Reference (optional)',
    materialReference: 'Material Reference',
    shapeReference: 'Shape Reference',
    description: 'Description',
    active: 'Active for customers',
    image: 'Model Image',
    uploading: 'Uploading...',
    confirmEdit: 'Edit',
    cancelEdit: 'Cancel edit',
    savePublish: 'Save & Publish',
    createSubmit: 'Create model',
    deleteBtn: 'Delete permanently',
    lockedBadge: 'Locked by {owner}',
    stalePackageBadge: 'Linked 003.2 package unpublished',
    referencedHint: 'Referenced by saved Member designs',
    savedNotice: 'Ring model updated successfully.',
  },
};

export default function ManagerRingModelsPage() {
  const t = useT(MESSAGES);
  const mgr = useManagerRingModels();
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    modelCode: '',
    name: '',
    packageReference: '',
    materialReference: 'MAT-SILVER-925',
    shapeReference: 'SHAPE-ROUND',
    description: '',
    imageMediaId: null,
    active: false,
  });

  if (mgr.loading) {
    return (
      <div style={{ padding: 24 }} role="status">
        <p>{t('loading')}</p>
      </div>
    );
  }

  if (mgr.loadError) {
    return (
      <div style={{ padding: 24 }} role="alert">
        <p>{t('loadError')}</p>
        <button type="button" onClick={mgr.loadModels}>
          {t('retry')}
        </button>
      </div>
    );
  }

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    const ok = await mgr.createModel(createForm);
    if (ok) {
      setShowCreate(false);
      setCreateForm({
        modelCode: '',
        name: '',
        packageReference: '',
        materialReference: 'MAT-SILVER-925',
        shapeReference: 'SHAPE-ROUND',
        description: '',
        imageMediaId: null,
        active: false,
      });
    }
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '20px 24px 48px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>{t('title')}</h1>
          <p style={{ margin: '4px 0 0', color: '#475569' }}>{t('subtitle')}</p>
        </div>
        <button type="button" onClick={() => setShowCreate((v) => !v)}>
          + {t('createNew')}
        </button>
      </header>

      {mgr.actionNotice && (
        <div role="status" style={{ padding: 12, background: '#dcfce7', borderRadius: 8 }}>
          {t('savedNotice')}
        </div>
      )}

      {mgr.actionError && (
        <div role="alert" style={{ padding: 12, background: '#fee2e2', color: '#7f1d1d', borderRadius: 8 }}>
          <strong>{mgr.actionError.code}</strong>: {mgr.actionError.message}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateSubmit} style={{ border: '1px solid #cbd5e1', borderRadius: 10, padding: 16, display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0 }}>{t('createTitle')}</h2>
          <label>
            {t('modelCode')}
            <input
              required
              value={createForm.modelCode}
              onChange={(e) => setCreateForm((p) => ({ ...p, modelCode: e.target.value }))}
              style={{ width: '100%' }}
            />
          </label>
          <label>
            {t('name')}
            <input
              required
              value={createForm.name}
              onChange={(e) => setCreateForm((p) => ({ ...p, name: e.target.value }))}
              style={{ width: '100%' }}
            />
          </label>
          <label>
            {t('packageReference')}
            <input
              list="ring-model-pkg-options"
              value={createForm.packageReference}
              onChange={(e) => setCreateForm((p) => ({ ...p, packageReference: e.target.value }))}
              style={{ width: '100%' }}
            />
            <datalist id="ring-model-pkg-options">
              {CANONICAL_PACKAGE_CONTEXTS.map((pkg) => (
                <option key={pkg} value={pkg} />
              ))}
            </datalist>
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label>
              {t('materialReference')}
              <input
                required
                value={createForm.materialReference}
                onChange={(e) => setCreateForm((p) => ({ ...p, materialReference: e.target.value }))}
                style={{ width: '100%' }}
              />
            </label>
            <label>
              {t('shapeReference')}
              <input
                required
                value={createForm.shapeReference}
                onChange={(e) => setCreateForm((p) => ({ ...p, shapeReference: e.target.value }))}
                style={{ width: '100%' }}
              />
            </label>
          </div>
          <label>
            {t('image')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={mgr.uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const mediaId = await mgr.uploadImage(file);
                if (mediaId) setCreateForm((p) => ({ ...p, imageMediaId: mediaId }));
              }}
            />
          </label>
          {createForm.imageMediaId && (
            <RingModelImage mediaId={createForm.imageMediaId} alt={createForm.name} style={{ width: 96, height: 96, objectFit: 'cover' }} />
          )}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={createForm.active}
              onChange={(e) => setCreateForm((p) => ({ ...p, active: e.target.checked }))}
            />
            {t('active')}
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" disabled={mgr.submitting || mgr.uploading}>
              {t('createSubmit')}
            </button>
            <button type="button" onClick={() => setShowCreate(false)}>
              {t('cancelEdit')}
            </button>
          </div>
        </form>
      )}

      {mgr.editingCode && mgr.formState && (
        <section style={{ border: '2px solid #b45309', borderRadius: 10, padding: 16, display: 'grid', gap: 10, background: '#fffbeb' }}>
          <h2 style={{ margin: 0 }}>{t('editTitle', { code: mgr.editingCode })}</h2>
          <label>
            {t('name')}
            <input
              value={mgr.formState.name}
              onChange={(e) => mgr.updateForm({ name: e.target.value })}
              style={{ width: '100%' }}
            />
          </label>
          <label>
            {t('packageReference')}
            <input
              list="ring-model-pkg-options"
              value={mgr.formState.packageReference}
              onChange={(e) => mgr.updateForm({ packageReference: e.target.value })}
              style={{ width: '100%' }}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label>
              {t('materialReference')}
              <input
                value={mgr.formState.materialReference}
                onChange={(e) => mgr.updateForm({ materialReference: e.target.value })}
                style={{ width: '100%' }}
              />
            </label>
            <label>
              {t('shapeReference')}
              <input
                value={mgr.formState.shapeReference}
                onChange={(e) => mgr.updateForm({ shapeReference: e.target.value })}
                style={{ width: '100%' }}
              />
            </label>
          </div>
          <label>
            {t('description')}
            <textarea
              value={mgr.formState.description}
              onChange={(e) => mgr.updateForm({ description: e.target.value })}
              style={{ width: '100%' }}
            />
          </label>
          <label>
            {t('image')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={mgr.uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const mediaId = await mgr.uploadImage(file);
                if (mediaId) mgr.updateForm({ imageMediaId: mediaId });
              }}
            />
          </label>
          {mgr.formState.imageMediaId && (
            <RingModelImage mediaId={mgr.formState.imageMediaId} alt={mgr.formState.name} />
          )}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={mgr.formState.active}
              onChange={(e) => mgr.updateForm({ active: e.target.checked })}
            />
            {t('active')}
          </label>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" disabled={mgr.submitting} onClick={mgr.commitEdit}>
              {t('savePublish')}
            </button>
            <button type="button" disabled={mgr.submitting} onClick={mgr.cancelEdit}>
              {t('cancelEdit')}
            </button>
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gap: 12 }}>
        {mgr.models.map((m) => {
          const isUpdating = m.editStatus === 'UPDATING';
          const isEditingThis = mgr.editingCode === m.modelCode;
          return (
            <article
              key={m.modelCode}
              data-testid={`ring-model-card-${m.modelCode}`}
              style={{
                border: '1px solid #e2e8f0',
                borderRadius: 10,
                padding: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                background: '#ffffff',
              }}
            >
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                {m.imageMediaId && (
                  <RingModelImage mediaId={m.imageMediaId} alt={m.name} />
                )}
                <div>
                  <strong>{m.name}</strong> <code>({m.modelCode})</code>
                  <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
                    <span>{m.active ? 'ACTIVE' : 'INACTIVE'}</span>
                    {m.difficultyLevel && <span> · {m.difficultyLevel} ({m.difficultyScore})</span>}
                    {m.estimatedPrice && <span> · {m.estimatedPrice}</span>}
                  </div>
                  {isUpdating && (
                    <div style={{ fontSize: 13, color: '#b45309', marginTop: 4 }}>
                      {t('lockedBadge', { owner: m.lockedByName || m.lockedBy || 'Manager' })}
                    </div>
                  )}
                  {m.stalePackageWarning && (
                    <div style={{ fontSize: 13, color: '#b45309', marginTop: 4 }}>
                      {t('stalePackageBadge')}
                    </div>
                  )}
                  {m.referencedByDesigns && (
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {t('referencedHint')}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  disabled={mgr.submitting || isUpdating || Boolean(mgr.editingCode && !isEditingThis)}
                  onClick={() => mgr.startEdit(m.modelCode)}
                >
                  {t('confirmEdit')}
                </button>
                <button
                  type="button"
                  disabled={mgr.submitting || m.referencedByDesigns || isUpdating}
                  onClick={() => mgr.deleteModel(m.modelCode)}
                >
                  {t('deleteBtn')}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
