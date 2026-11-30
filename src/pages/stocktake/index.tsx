import WmsPage, { FilterChips } from '@/components/wms-page';
import { startStocktake } from '@/features/wms-demo/operations';
import { update, useWmsDemo } from '@/features/wms-demo/store';
import { Alert, App, Button, Progress, Table } from 'antd';
import React, { useState } from 'react';
import CountDetail from './count-detail';
import './style.css';
const colors: Record<string, string> = {
  未盘: '#b5c0cf',
  相符: '#18a866',
  待核实: '#e8890c',
  已修正: '#2f7cf6',
  已忽略: '#8c78cc',
  不可盘: '#e0e5ed',
};
export default function StocktakePage() {
  const state = useWmsDemo();
  const { message } = App.useApp();
  const [column, setColumn] = useState('0');
  const [selected, setSelected] = useState<number>();
  const round = state.rounds[0];
  const pending = round?.items.filter((i) => i.status === '未盘').length || 0;
  const differences = round?.items.filter((i) => i.status === '待核实').length || 0;
  const shelf = state.trays.filter((t) => !t.offline && !t.fault);
  const start = (mode: 'auto' | 'manual') => {
    try {
      update((s) => startStocktake(s, Number(column), mode));
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  const item = round?.items.find((i) => i.trayId === selected);
  return (
    <WmsPage title="库存盘点">
      <section className="wms-stats">
        {[
          { label: '库存总数', value: state.trays.reduce((n, t) => n + t.qty, 0), unit: '件' },
          { label: '在架货仓', value: shelf.length, unit: '盘' },
          { label: '空货仓', value: shelf.filter((t) => !t.qty).length, unit: '盘' },
          {
            label: '盘点进度',
            value: round ? `${round.items.length - pending}/${round.items.length}` : '未开始',
            unit: '',
          },
        ].map((s) => (
          <div className="wms-stat" key={s.label}>
            <span>{s.label}</span>
            <strong>
              {s.value}
              <small>{s.unit}</small>
            </strong>
          </div>
        ))}
      </section>
      <div className="wms-heading">
        <div>
          <p className="wms-muted">按列筛选（同时选择新盘点的范围）</p>
          <FilterChips
            value={column}
            onChange={setColumn}
            options={[0, 1, 2, 3].map((i) => ({ value: String(i), label: i ? `第 ${i} 列` : '全部' }))}
          />
        </div>
        <div className="wms-actions">
          <Button type="primary" disabled={!!pending || !!differences} onClick={() => start('auto')}>
            开启自动盘点
          </Button>
          <Button disabled={!!pending || !!differences} onClick={() => start('manual')}>
            开始人工盘点
          </Button>
        </div>
      </div>
      <div className="count-legend">
        {Object.entries(colors).map(([name, color]) => (
          <span key={name}>
            <i style={{ background: color }} />
            {name}
          </span>
        ))}
      </div>
      {round && (
        <Alert
          type={differences ? 'warning' : 'info'}
          showIcon
          message={`${round.id} · ${round.mode === 'auto' ? '自动' : '人工'}盘点 · ${
            pending ? `待盘 ${pending} 盘` : '盘点记录完成'
          }${differences ? `，${differences} 盘差异待核实` : ''}`}
          description={
            pending
              ? round.mode === 'auto'
                ? '正在模拟自动读取各货盘库存，切换菜单后仍会继续。'
                : '点击本轮货盘录入实际数量。'
              : differences
              ? '点击橙色货盘核实并修正库存，或忽略差异。'
              : '本轮已完成，可开始新一轮盘点。'
          }
        />
      )}
      {round && pending > 0 && (
        <Progress percent={Math.round(((round.items.length - pending) / round.items.length) * 100)} status="active" />
      )}
      {[1, 2, 3]
        .filter((c) => column === '0' || c === Number(column))
        .map((c) => (
          <section className="wms-panel" key={c}>
            <h3>
              第 {c} 列{' '}
              <span className="wms-muted">
                编号 {c}-01 – {c}-65 · 在架 {shelf.filter((t) => t.column === c).length} 盘
              </span>
            </h3>
            <div className="count-grid">
              {state.trays
                .filter((t) => t.column === c)
                .map((t) => {
                  const result = round?.items.find((i) => i.trayId === t.id);
                  const color = colors[result?.status || (t.offline || t.fault ? '不可盘' : '未盘')];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className="count-cell"
                      style={{ '--count-color': color } as React.CSSProperties}
                      disabled={!result}
                      onClick={() => setSelected(t.id)}
                      title={
                        result?.status ||
                        (t.fault ? '故障货盘不参与盘点' : t.offline ? '离架货盘不参与盘点' : '请先创建盘点')
                      }
                    >
                      <b>{t.code}</b>
                      <span>{t.sku || '未绑定'}</span>
                      <strong>
                        {t.qty}
                        <small> 件</small>
                      </strong>
                      <em>{result?.status || (t.fault ? '故障' : t.offline ? '不在货架' : '未盘')}</em>
                    </button>
                  );
                })}
            </div>
          </section>
        ))}
      {state.rounds.length > 0 && (
        <section className="wms-panel">
          <h3>盘点历史</h3>
          <Table
            rowKey="id"
            size="small"
            scroll={{ x: 600 }}
            pagination={{ pageSize: 5 }}
            dataSource={state.rounds}
            columns={[
              { title: '轮次', dataIndex: 'id' },
              { title: '方式', render: (_, r) => (r.mode === 'auto' ? '自动' : '人工') },
              { title: '范围', render: (_, r) => (r.column ? `第 ${r.column} 列` : '全部') },
              {
                title: '已盘 / 总数',
                render: (_, r) => `${r.items.filter((i) => i.status !== '未盘').length} / ${r.items.length}`,
              },
              { title: '差异待核实', render: (_, r) => r.items.filter((i) => i.status === '待核实').length },
              { title: '创建时间', dataIndex: 'created' },
            ]}
          />
        </section>
      )}
      {item && <CountDetail key={item.trayId} item={item} onClose={() => setSelected(undefined)} />}
    </WmsPage>
  );
}
