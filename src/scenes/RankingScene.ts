import * as Phaser from 'phaser';
import { SCREEN } from '../config/balance';
import { COLORS, RANKING_VIEW } from '../config/theme';
import { fetchRanking, isRankingReady, type RankingEntry } from '../services/ranking';
import { Button } from '../ui/Button';
import { addDiamond } from '../ui/diamond';
import { formatDepth, formatPlayTime } from '../ui/labels';
import { addText, setupCamera } from '../ui/view';

const CENTER_X = SCREEN.width / 2;

export class RankingScene extends Phaser.Scene {
  private entries: readonly RankingEntry[] = [];
  private page = 0;
  /** 불러올 때마다 바뀐다. 화면을 떠난 뒤 도착한 응답을 버리는 데 쓴다 */
  private request = 0;
  private content!: Phaser.GameObjects.Container;

  constructor() {
    super('Ranking');
  }

  create(): void {
    setupCamera(this);
    this.add.rectangle(0, 0, SCREEN.width, SCREEN.height, COLORS.shaft).setOrigin(0);
    addText(this, CENTER_X, 36, '랭킹', 28);
    this.content = this.add.container(0, 0);
    new Button(this, {
      x: CENTER_X,
      y: 598,
      width: 200,
      height: 48,
      label: '처음 화면',
      fontSize: 18,
      onClick: () => this.scene.start('Title'),
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.request += 1;
    });
    void this.loadRanking();
  }

  private async loadRanking(): Promise<void> {
    this.request += 1;
    const { request } = this;
    if (!isRankingReady()) {
      this.showMessage('랭킹은 아직 준비 중이에요.\n게임은 그대로 즐길 수 있어요.');
      return;
    }
    this.showMessage('순위를 불러오는 중…');
    try {
      const entries = await fetchRanking();
      if (request !== this.request) return;
      this.entries = entries;
      this.page = 0;
      if (entries.length === 0) this.showMessage('아직 등록된 기록이 없어요.\n첫 번째 주인공이 되어 보세요!');
      else this.showPage();
    } catch {
      if (request !== this.request) return;
      this.showMessage('순위를 불러오지 못했어요.\n인터넷 연결을 확인해 주세요.\n게임은 그대로 즐길 수 있어요.');
      const retry = new Button(this, {
        x: CENTER_X,
        y: 390,
        width: 180,
        height: 54,
        label: '다시 시도',
        fontSize: 18,
        onClick: () => void this.loadRanking(),
      });
      this.content.add([...retry.parts]);
    }
  }

  private showMessage(message: string): void {
    this.content.removeAll(true);
    this.content.add(addText(this, CENTER_X, 290, message, 17, COLORS.subText).setLineSpacing(8));
  }

  private showPage(): void {
    this.content.removeAll(true);
    const { rowsPerPage, firstRowY, rowGap, pagerY } = RANKING_VIEW;
    const start = this.page * rowsPerPage;
    this.entries.slice(start, start + rowsPerPage).forEach((entry, index) => {
      this.addRow(entry, start + index + 1, firstRowY + index * rowGap);
    });

    const pageCount = Math.ceil(this.entries.length / rowsPerPage);
    if (pageCount <= 1) return;
    const addPager = (x: number, label: string, step: number) => {
      const target = this.page + step;
      const button = new Button(this, {
        x,
        y: pagerY,
        width: 90,
        height: 46,
        label,
        fontSize: 16,
        onClick: () => {
          this.page = target;
          this.showPage();
        },
      });
      button.setEnabled(target >= 0 && target < pageCount);
      this.content.add([...button.parts]);
    };
    addPager(CENTER_X - 110, '이전', -1);
    addPager(CENTER_X + 110, '다음', 1);
    this.content.add(addText(this, CENTER_X, pagerY, `${this.page + 1} / ${pageCount}`, 16));
  }

  private addRow(entry: RankingEntry, rank: number, y: number): void {
    const { rankX, nameX, nameWidth, diamondX, depthX, timeX } = RANKING_VIEW;
    // Phaser의 글자는 그림으로 그려지므로 닉네임에 HTML이 있어도 글자 그대로 보인다
    const name = addText(this, nameX, y, entry.nickname, 16).setOrigin(0, 0.5);
    if (name.width > nameWidth) name.setScale(nameWidth / name.width);
    this.content.add([
      addText(this, rankX, y, `${rank}`, 15, rank <= 3 ? COLORS.warnText : COLORS.subText),
      name,
      addText(this, depthX, y, formatDepth(entry.depth), 15).setOrigin(1, 0.5),
      addText(this, timeX, y, formatPlayTime(entry.playMs), 12, COLORS.subText).setOrigin(1, 0.5),
    ]);
    if (entry.hasDiamond) this.content.add(addDiamond(this, diamondX, y, 0.15));
  }
}
