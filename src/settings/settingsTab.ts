/**
 * [INPUT]: 依赖 Obsidian PluginSettingTab/Setting 与 storage/types 的设置模型
 * [OUTPUT]: 对外提供 AnnotationSettingsTab，使用 Setting 标题组织默认颜色、统一标签、导出与阅读笔记目录、阅读与迁移设置
 * [POS]: settings 模块的用户配置界面，被 main.ts 注册
 * [PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
 */

import { AbstractInputSuggest, App, Notice, PluginSettingTab, Setting, setIcon, TFolder } from "obsidian";

import type OverlayAnnotationsPlugin from "../../main";
import { normalizeReadingNoteFolder } from "../readingNotes/readingNoteBinding";
import { normalizeExportFolder } from "../storage/exportDestination";
import {
  ANNOTATION_COLORS,
  AnnotationColor,
  COLOR_LABELS,
  EPUB_HIGHLIGHT_STYLES,
  EPUB_READING_THEMES,
  EpubFontFamily,
  EpubFlowMode,
  EpubHighlightStyle,
  EpubReadingProfile,
  EpubReadingTheme,
  EpubTextAlign,
  normalizeEpubReadingProfile,
} from "../storage/types";
import {
  cloneDefaultAnnotationTags,
  createCustomAnnotationTag,
  MAX_ENABLED_ANNOTATION_TAGS,
  normalizeTagLabel,
  TAG_ICON_OPTIONS,
  validateAnnotationTags,
} from "../tags/tagDomain";

export class AnnotationSettingsTab extends PluginSettingTab {
  private customFontSaveTimer: number | null = null;

  constructor(private readonly plugin: OverlayAnnotationsPlugin) {
    super(plugin.app, plugin);
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl).setName("墨光批注").setHeading();

    new Setting(containerEl)
      .setName("默认高亮颜色")
      .addDropdown((dropdown) => {
        for (const color of ANNOTATION_COLORS) {
          dropdown.addOption(color, COLOR_LABELS[color]);
        }
        dropdown.setValue(this.plugin.settings.defaultHighlightColor).onChange(async (value) => {
          this.plugin.settings.defaultHighlightColor = value as AnnotationColor;
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("默认作者")
      .addText((text) => {
        text.setValue(this.plugin.settings.defaultAuthor).onChange(async (value) => {
          this.plugin.settings.defaultAuthor = value.trim() || "读者";
          await this.plugin.saveSettings();
        });
      });

    new Setting(containerEl)
      .setName("重命名时迁移批注")
      .addToggle((toggle) => {
        toggle.setValue(this.plugin.settings.migrateOnRename).onChange(async (value) => {
          this.plugin.settings.migrateOnRename = value;
          await this.plugin.saveSettings();
        });
      });

    this.renderTagSettings();
    this.renderExportSettings();
    this.renderEpubSettings();
    this.renderPdfSettings();
    this.renderReadingNoteSettings();
  }

  private renderExportSettings(): void {
    new Setting(this.containerEl).setName("手动导出 · 批注摘要").setHeading();
    new Setting(this.containerEl)
      .setName("批注导出文件夹")
      .setDesc("仅影响之后导出的 Markdown 摘要。填写库内路径，输入 / 保存到库根目录；留空时单文件导出与原文同目录，全库导出到库根目录。")
      .addText((text) => {
        text.setValue(this.plugin.settings.exportFolder);
        new VaultFolderSuggest(this.app, text.inputEl);
        text.onChange(async (value) => {
          const folder = normalizeExportFolder(value);
          text.inputEl.setCustomValidity(folder === null ? "请输入有效的库内文件夹路径" : "");
          if (folder === null) {
            text.inputEl.reportValidity();
            return;
          }
          this.plugin.settings.exportFolder = folder;
          await this.plugin.saveSettings();
        });
      });
  }

  private renderReadingNoteSettings(): void {
    const { containerEl } = this;
    new Setting(containerEl).setName("自动同步 · 阅读笔记").setHeading();
    new Setting(containerEl)
      .setName("阅读笔记文件夹")
      .setDesc("新建 PDF 和电子书阅读笔记时使用。已绑定的笔记仍在原位置同步，不影响手动导出的摘要。")
      .addText((text) => {
        text.setValue(this.plugin.settings.readingNoteFolder);
        new VaultFolderSuggest(this.app, text.inputEl);
        text.onChange(async (value) => {
          const folder = normalizeReadingNoteFolder(value);
          if (!folder) {
            text.inputEl.setCustomValidity("请输入 Vault 内的非空文件夹路径");
            return;
          }
          text.inputEl.setCustomValidity("");
          this.plugin.settings.readingNoteFolder = folder;
          await this.plugin.saveSettings();
        });
      });
  }

  private renderTagSettings(): void {
    const { containerEl } = this;
    new Setting(containerEl).setName("批注标签").setHeading();
    containerEl.createDiv({
      cls: "setting-item-description",
      text: `标签用于分类笔记和想法。最多启用 ${MAX_ENABLED_ANNOTATION_TAGS} 个；修改名称会立即同步显示，不会批量改写批注文件。`,
    });

    const section = containerEl.createDiv({ cls: "yh-tag-settings" });
    let draft = this.plugin.settings.annotationTags.map((tag) => ({ ...tag }));
    const error = section.createDiv({ cls: "yh-tag-settings-error hidden" });
    const list = section.createDiv({ cls: "yh-tag-settings-list" });
    const actions = section.createDiv({ cls: "yh-tag-settings-actions" });
    const add = actions.createEl("button", { text: "添加标签", attr: { type: "button" } });
    const reset = actions.createEl("button", { attr: { type: "button", title: "恢复默认标签", "aria-label": "恢复默认标签" } });
    setIcon(reset, "rotate-ccw");
    const save = actions.createEl("button", { text: "保存标签", cls: "mod-cta", attr: { type: "button" } });

    const refreshValidation = (): void => {
      const validation = validateAnnotationTags(draft);
      error.toggleClass("hidden", !validation);
      error.setText(validation ?? "");
      save.disabled = Boolean(validation);
      add.disabled = draft.filter((tag) => tag.enabled).length >= MAX_ENABLED_ANNOTATION_TAGS;
    };

    const renderRows = (): void => {
      list.empty();
      draft.forEach((tag, index) => {
        const row = list.createDiv({ cls: "yh-tag-settings-row" });
        const icon = row.createEl("select", { cls: "dropdown", attr: { "aria-label": `${tag.name} 图标` } });
        for (const option of TAG_ICON_OPTIONS) {
          icon.createEl("option", { text: option.label, value: option.id });
        }
        icon.value = tag.icon;
        icon.addEventListener("change", () => {
          tag.icon = icon.value;
          refreshValidation();
        });

        const name = row.createEl("input", { cls: "text", attr: { type: "text", maxlength: "20", "aria-label": "标签名称" } });
        name.value = tag.name;
        name.addEventListener("input", () => {
          tag.name = name.value;
          refreshValidation();
        });
        name.addEventListener("change", () => {
          tag.name = normalizeTagLabel(name.value);
          name.value = tag.name;
          refreshValidation();
        });

        const enabled = row.createEl("input", { attr: { type: "checkbox", "aria-label": `${tag.name} 已启用` } });
        enabled.checked = tag.enabled;
        enabled.addEventListener("change", () => {
          tag.enabled = enabled.checked;
          refreshValidation();
        });

        const up = row.createEl("button", { attr: { type: "button", title: "上移", "aria-label": "上移" } });
        setIcon(up, "chevron-up");
        up.disabled = index === 0;
        up.addEventListener("click", () => {
          [draft[index - 1], draft[index]] = [draft[index], draft[index - 1]];
          renderRows();
          refreshValidation();
        });

        const down = row.createEl("button", { attr: { type: "button", title: "下移", "aria-label": "下移" } });
        setIcon(down, "chevron-down");
        down.disabled = index === draft.length - 1;
        down.addEventListener("click", () => {
          [draft[index], draft[index + 1]] = [draft[index + 1], draft[index]];
          renderRows();
          refreshValidation();
        });
      });
    };

    add.addEventListener("click", () => {
      draft.push(createCustomAnnotationTag(`custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`));
      renderRows();
      refreshValidation();
    });

    reset.addEventListener("click", () => {
      if (!window.confirm("恢复默认标签名称、图标和顺序？自定义标签会保留。")) {
        return;
      }
      const customTags = draft.filter((tag) => !tag.builtIn);
      const candidate = [...cloneDefaultAnnotationTags(), ...customTags];
      const validation = validateAnnotationTags(candidate);
      if (validation) {
        new Notice(`无法恢复默认标签：${validation}`);
        return;
      }
      draft = candidate;
      renderRows();
      refreshValidation();
    });

    save.addEventListener("click", async () => {
      const validation = validateAnnotationTags(draft);
      if (validation) {
        new Notice(validation);
        refreshValidation();
        return;
      }
      this.plugin.settings.annotationTags = draft.map((tag) => ({ ...tag, name: normalizeTagLabel(tag.name) }));
      await this.plugin.saveSettings();
      new Notice("批注标签已保存");
      this.display();
    });

    renderRows();
    refreshValidation();
  }

  /** EPUB 阅读相关设置：统一排版 profile 与批注高亮样式。 */
  private renderEpubSettings(): void {
    const { containerEl } = this;
    new Setting(containerEl).setName(`EPUB 阅读（当前设备：${this.plugin.getEpubReadingDeviceLabel()}）`).setHeading();

    const profile = this.getEpubProfile();

    new Setting(containerEl)
      .setName("字体")
      .setDesc("仅使用本机或书籍已有字体，不下载字体文件。")
      .addDropdown((dropdown) => {
        dropdown.addOption("publisher", "跟随书籍");
        dropdown.addOption("serif", "衬线字体");
        dropdown.addOption("sans", "无衬线字体");
        dropdown.addOption("kaiti", "楷体");
        dropdown.setValue(profile.fontFamily).onChange(async (value) => {
          await this.updateEpubProfile({ fontFamily: value as EpubFontFamily });
        });
      });

    new Setting(containerEl)
      .setName("启用本机字体")
      .setDesc("使用当前设备已安装的字体，不下载字体文件；字体不存在时自动回退。")
      .addToggle((toggle) => {
        toggle.setValue(profile.customFontEnabled === true).onChange(async (value) => {
          await this.updateEpubProfile({ customFontEnabled: value });
        });
      });

    new Setting(containerEl)
      .setName("本机字体名称")
      .setDesc("例如 Microsoft YaHei、LXGW WenKai；只填写一个名称，最多 128 个字符。")
      .addText((text) => {
        let latestValue = profile.customFontFamily ?? "";
        text
          .setPlaceholder("Microsoft YaHei")
          .setValue(latestValue)
          .onChange((value) => {
            latestValue = value;
            this.scheduleCustomFontSave(latestValue);
          });
        text.inputEl.addEventListener("blur", () => {
          this.clearCustomFontSaveTimer();
          void this.updateEpubProfile(normalizeEpubReadingProfile({
            ...this.getEpubProfile(),
            customFontFamily: latestValue,
          }));
        });
      });

    new Setting(containerEl)
      .setName("阅读字号")
      .setDesc("EPUB 正文基础字号（px）。")
      .addSlider((slider) => {
        slider
          .setLimits(12, 28, 1)
          .setValue(profile.fontSize)
          .setDynamicTooltip()
          .onChange(async (value) => {
            await this.updateEpubProfile({ fontSize: value });
          });
      });

    new Setting(containerEl)
      .setName("行距")
      .setDesc("正文行高倍数，范围 1.4 至 2.2。")
      .addSlider((slider) => {
        slider
          .setLimits(1.4, 2.2, 0.1)
          .setValue(profile.lineHeight)
          .setDynamicTooltip()
          .onChange(async (value) => {
            await this.updateEpubProfile({ lineHeight: value });
          });
      });

    new Setting(containerEl)
      .setName("正文宽度")
      .setDesc("正文最大宽度（px），范围 520 至 1000。")
      .addSlider((slider) => {
        slider
          .setLimits(520, 1000, 10)
          .setValue(profile.contentWidth)
          .setDynamicTooltip()
          .onChange(async (value) => {
            await this.updateEpubProfile({ contentWidth: value });
          });
      });

    new Setting(containerEl)
      .setName("正文对齐")
      .addDropdown((dropdown) => {
        dropdown.addOption("start", "跟随书籍");
        dropdown.addOption("justify", "两端对齐");
        dropdown.setValue(profile.textAlign).onChange(async (value) => {
          await this.updateEpubProfile({ textAlign: value as EpubTextAlign });
        });
      });

    new Setting(containerEl)
      .setName("阅读主题")
      .setDesc("EPUB 阅读区背景与文字配色。")
      .addDropdown((dropdown) => {
        for (const theme of EPUB_READING_THEMES) {
          dropdown.addOption(theme.id, theme.label);
        }
        dropdown.setValue(profile.theme).onChange(async (value) => {
          await this.updateEpubProfile({ theme: value as EpubReadingTheme });
        });
      });

    new Setting(containerEl)
      .setName("电子墨水模式")
      .setDesc("EPUB 使用纯黑白、高对比、无动画和无阴影界面；不改变 Obsidian 全局主题。")
      .addToggle((toggle) => {
        toggle.setValue(profile.einkMode === true).onChange(async (value) => {
          await this.updateEpubProfile({ einkMode: value });
        });
      });

    new Setting(containerEl)
      .setName("翻页模式")
      .setDesc("翻页为分页布局；滚动为连续滚动阅读。")
      .addDropdown((dropdown) => {
        dropdown.addOption("paginated", "翻页");
        dropdown.addOption("scrolled", "滚动");
        dropdown.setValue(profile.flow).onChange(async (value) => {
          await this.updateEpubProfile({ flow: value as EpubFlowMode });
        });
      });

    new Setting(containerEl)
      .setName("恢复当前设备排版")
      .setDesc("删除当前设备的本机覆盖值，回到同步默认排版。")
      .addButton((button) => {
        button.setButtonText("恢复默认").onClick(async () => {
          await this.plugin.resetEpubReadingProfile();
          new Notice("已恢复当前设备的 EPUB 默认排版");
          this.display();
        });
      });

    new Setting(containerEl)
      .setName("高亮样式")
      .setDesc("EPUB 文本标注的默认呈现样式。")
      .addDropdown((dropdown) => {
        for (const style of EPUB_HIGHLIGHT_STYLES) {
          dropdown.addOption(style.id, style.label);
        }
        dropdown.setValue(this.plugin.settings.epubHighlightStyle).onChange(async (value) => {
          this.plugin.settings.epubHighlightStyle = value as EpubHighlightStyle;
          await this.plugin.saveSettings();
        });
      });
  }

  private renderPdfSettings(): void {
    const { containerEl } = this;
    new Setting(containerEl).setName("PDF 阅读").setHeading();
    new Setting(containerEl)
      .setName("记录 PDF 阅读进度")
      .setDesc("保存当前页和阅读进度；关闭后不会删除已有进度。")
      .addToggle((toggle) => {
        toggle.setValue(this.plugin.settings.pdfProgressTracking).onChange(async (value) => {
          this.plugin.settings.pdfProgressTracking = value;
          await this.plugin.saveSettings();
          await this.plugin.refreshAnnotations();
        });
      });
  }

  private getEpubProfile(): EpubReadingProfile {
    return this.plugin.getEpubReadingProfile();
  }

  private async updateEpubProfile(patch: Partial<EpubReadingProfile>): Promise<void> {
    await this.plugin.updateEpubReadingProfile({ ...this.getEpubProfile(), ...patch });
  }

  private scheduleCustomFontSave(value: string): void {
    this.clearCustomFontSaveTimer();
    this.customFontSaveTimer = window.setTimeout(() => {
      this.customFontSaveTimer = null;
      void this.updateEpubProfile({ customFontFamily: value });
    }, 300);
  }

  private clearCustomFontSaveTimer(): void {
    if (this.customFontSaveTimer !== null) {
      window.clearTimeout(this.customFontSaveTimer);
      this.customFontSaveTimer = null;
    }
  }
}

class VaultFolderSuggest extends AbstractInputSuggest<TFolder> {
  constructor(app: App, private readonly input: HTMLInputElement) {
    super(app, input);
  }

  protected getSuggestions(query: string): TFolder[] {
    const needle = query.trim().toLocaleLowerCase();
    return this.app.vault.getAllLoadedFiles()
      .filter((file): file is TFolder => file instanceof TFolder && Boolean(file.path)
        && file.path.toLocaleLowerCase().includes(needle))
      .slice(0, 30);
  }

  renderSuggestion(folder: TFolder, el: HTMLElement): void {
    el.setText(folder.path);
  }

  selectSuggestion(folder: TFolder): void {
    this.setValue(folder.path);
    this.input.dispatchEvent(new Event("input", { bubbles: true }));
    this.close();
  }
}
