import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

interface ChipGridProps<T> {
  items: readonly T[];
  renderItem: (item: T, index: number) => ReactNode;
  keyOf: (item: T, index: number) => string;
  /** 기본 2열. 어떤 폰 폭에서도 한 줄에 두 개씩 고정한다. */
  columns?: number;
  gap?: number;
  testID?: string;
}

/**
 * 네 개짜리 선택 칩(업종 톤·SNS 채널·답장 상황)을 2×2로 고정하는 그리드.
 *
 * 예전에는 `flexWrap` + `width: '48.5%'`를 썼는데, 360dp 폰에서 0.4px이 넘치면
 * 두 개가 한 줄에 안 들어가 한 줄에 하나씩 세로로 떨어졌다. 행을 직접 나누고
 * 각 칸을 `flex: 1`로 두면 폭 계산 없이 항상 2×2가 된다.
 */
export function ChipGrid<T>({
  items,
  renderItem,
  keyOf,
  columns = 2,
  gap = 10,
  testID,
}: ChipGridProps<T>) {
  const rows: T[][] = [];
  items.forEach((item, index) => {
    if (index % columns === 0) rows.push([]);
    rows[rows.length - 1].push(item);
  });

  return (
    <View testID={testID} style={{ gap }}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={[styles.row, { gap }]}>
          {row.map((item, index) => (
            <View key={keyOf(item, rowIndex * columns + index)} style={styles.cell}>
              {renderItem(item, rowIndex * columns + index)}
            </View>
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }).map((_, filler) => (
                <View key={`filler-${filler}`} style={styles.cell} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  cell: { flex: 1, minWidth: 0 },
});
