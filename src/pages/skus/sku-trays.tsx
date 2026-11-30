import WmsPage from '@/components/wms-page';
import { bindSkuTray, getSkuList, SKU_QUERY_KEY, unbindSkuTray } from '@/services/sku/skuAPI';
import { getSlotList } from '@/services/slot/slotAPI';
import { history, useLocation, useQuery, useQueryClient } from '@umijs/max';
import { Alert, Button, Modal, Spin } from 'antd';
import { useRef, useState } from 'react';
import './sku-trays.css';

export default function SkuTrays() {
  const location = useLocation();
  const product: SkuAPI.FgSkuRespVO = { skuCode: new URLSearchParams(location.search).get('skuCode') || '' };
  const queryClient = useQueryClient();
  const [pendingBind, setPendingBind] = useState<SlotAPI.FgSlotRespVO>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const query = useQuery({
    queryKey: ['inventory', 'slots'],
    queryFn: ({ signal }) => getSlotList({ signal }),
    retry: false,
  });
  const skuQuery = useQuery({ queryKey: SKU_QUERY_KEY, queryFn: ({ signal }) => getSkuList({ signal }), retry: false });
  const currentSku = skuQuery.data?.find((item) => item.skuCode === product.skuCode);
  const sku = currentSku ?? product;
  const slots = [...(query.data ?? [])]
    .filter((slot) => slot.slotCode)
    .sort((a, b) => a.slotCode!.localeCompare(b.slotCode!));
  const bound = slots.filter((slot) => !!product.skuCode && slot.skuCode === product.skuCode);
  const bindable = slots.filter(
    (slot) => !slot.skuCode && !slot.occupiedTaskNo && ['EMPTY', 'OFF_SHELF', 'FAULT'].includes(slot.status ?? ''),
  );
  const loading = query.isFetching || skuQuery.isFetching;
  const loadError = query.error || skuQuery.error;
  const disabled = busy || loading || !!loadError || !currentSku;

  async function refresh() {
    setError('');
    await Promise.all([query.refetch(), skuQuery.refetch()]);
  }

  async function submit(kind: 'bind' | 'unbind', slot: SlotAPI.FgSlotRespVO) {
    if (submitting.current || disabled || !slot.slotCode) return;
    if (kind === 'bind' && (!product.skuCode || slot.status === 'FAULT')) return;
    if (kind === 'unbind' && ((slot.qty ?? 0) > 0 || !!slot.occupiedTaskNo)) return;
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      if (kind === 'bind') {
        await bindSkuTray(product.skuCode!, slot.slotCode);
        setPendingBind(undefined);
      } else {
        await unbindSkuTray(slot.slotCode);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory', 'slots'] }),
        queryClient.invalidateQueries({ queryKey: SKU_QUERY_KEY }),
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : kind === 'bind' ? '绑定失败' : '解绑失败');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="sku-trays-page">
      <WmsPage
        demo={false}
        title={`📦 绑定货盘：${sku.skuCode || '—'}`}
        actions={
          <>
            <Button disabled={busy} onClick={() => history.push('/skus')}>
              ← 返回
            </Button>
            <Button disabled={busy} loading={loading} onClick={() => void refresh()}>
              刷新
            </Button>
          </>
        }
      >
        <div className="sku-trays-bar">
          <span className="sku-trays-sub">
            {sku.goods ?? ''} · 已绑定 {sku.boundCount ?? '—'} / 设定 {sku.trayCount ?? '—'} 盘
          </span>
        </div>
        {!loading && !loadError && !currentSku && (
          <Alert type="warning" showIcon message="未找到产品，请返回产品规格重新选择" />
        )}
        {loadError && (
          <Alert
            type="error"
            showIcon
            message="货盘加载失败"
            description={loadError instanceof Error ? loadError.message : '请重试'}
          />
        )}
        {error && !pendingBind && <Alert type="error" showIcon message={error} />}
        <Spin spinning={loading}>
          <section className="sku-trays-card" aria-label="已绑定货盘">
            <div className="sku-trays-section-title">
              已绑定货盘<span>（点击 ✕ 解绑，有库存/占用的盘不可解绑）</span>
            </div>
            <div className="sku-trays-chips">
              {bound.map((slot) => {
                const occupied = (slot.qty ?? 0) > 0 || !!slot.occupiedTaskNo;
                return (
                  <span key={slot.slotCode} className="sku-trays-chip sku-trays-bound">
                    <button
                      className="sku-trays-code"
                      disabled={busy}
                      onClick={() => history.push(`/warehouse?slotCode=${encodeURIComponent(slot.slotCode!)}`)}
                    >
                      {slot.slotCode}
                    </button>
                    <span className="sku-trays-qty">{slot.qty ?? 0} 件</span>
                    <button
                      className="sku-trays-unbind"
                      aria-label={`解绑 ${slot.slotCode}`}
                      disabled={disabled || occupied}
                      title={occupied ? '有库存或任务占用，不可解绑' : '解绑'}
                      onClick={() => void submit('unbind', slot)}
                    >
                      ✕
                    </button>
                  </span>
                );
              })}
              {!bound.length && !loading && !loadError && (
                <span className="sku-trays-empty">该品类暂无绑定货盘，点击下方空盘绑定</span>
              )}
            </div>
          </section>
          <section className="sku-trays-card" aria-label="可绑定货盘">
            <div className="sku-trays-section-title">
              可绑定货盘<span>（点击格位绑定到本品类；故障盘置灰不可绑）</span>
            </div>
            <div className="sku-trays-chips">
              {bindable.map((slot) => (
                <button
                  key={slot.slotCode}
                  className="sku-trays-chip sku-trays-free"
                  disabled={disabled || !product.skuCode || slot.status === 'FAULT'}
                  title={slot.status === 'FAULT' ? '故障盘不可绑定' : '绑定'}
                  onClick={() => {
                    setError('');
                    setPendingBind(slot);
                  }}
                >
                  {slot.slotCode}
                  {slot.status === 'FAULT' && <span className="sku-trays-fault">故障</span>}
                </button>
              ))}
              {!bindable.length && !loading && !loadError && <span className="sku-trays-empty">无可用空盘</span>}
            </div>
          </section>
        </Spin>
        <Modal
          open={!!pendingBind}
          title={`绑定货盘 · ${pendingBind?.slotCode ?? ''}`}
          width={400}
          className="sku-trays-confirm"
          okText="确认绑定"
          cancelText="取消"
          confirmLoading={busy}
          okButtonProps={{ disabled }}
          cancelButtonProps={{ disabled: busy }}
          onCancel={() => {
            if (!submitting.current) {
              setPendingBind(undefined);
              setError('');
            }
          }}
          onOk={() => {
            if (pendingBind) void submit('bind', pendingBind);
          }}
        >
          <p>
            绑定后该盘<b>只能入本品类（{product.skuCode}）货物</b>；如需更换品类请先解绑。
          </p>
          {error && <Alert type="error" showIcon message={error} />}
        </Modal>
      </WmsPage>
    </div>
  );
}
