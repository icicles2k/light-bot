import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ComponentType, type EmbedBuilder, type Message } from 'discord.js';
import { noop } from './text.ts';
import { remove } from './chat.ts';

export const button = (id: string, label: string, style = ButtonStyle.Primary, disabled = false) =>
  new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
export const row = (...buttons: ButtonBuilder[]) => new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons);

export async function confirm(msg: Message<true>, question: string) {
  const prompt = await msg.channel.send({
    content: question,
    components: [row(button('yes', 'Confirm', ButtonStyle.Danger), button('no', 'Cancel', ButtonStyle.Secondary))],
    allowedMentions: { parse: [] }
  });
  try {
    const click = await prompt.awaitMessageComponent({
      componentType: ComponentType.Button,
      time: 30_000,
      filter: (i) => {
        if (i.user.id === msg.author.id) return true;
        void i.reply({ content: 'This is not your prompt.', flags: 'Ephemeral' }).catch(noop);
        return false;
      }
    });
    await click.deferUpdate();
    return click.customId === 'yes';
  } catch {
    return false;
  } finally {
    void remove(prompt);
  }
}

export async function paginate(msg: Message<true>, pages: EmbedBuilder[]) {
  let page = 0;
  const many = pages.length > 1;
  const view = () => ({
    embeds: [many ? pages[page].setFooter({ text: `Page ${page + 1} of ${pages.length}` }) : pages[page]],
    components: many ? [row(button('prev', '<', ButtonStyle.Primary, page === 0), button('next', '>', ButtonStyle.Primary, page === pages.length - 1))] : [],
    allowedMentions: { parse: [] }
  });
  const sent = await msg.channel.send(view());
  if (!many) return;
  const collector = sent.createMessageComponentCollector({ componentType: ComponentType.Button, time: 60_000 });
  collector.on('collect', async (i) => {
    if (i.user.id !== msg.author.id) return void i.reply({ content: 'This is not your component.', flags: 'Ephemeral' }).catch(noop);
    page = Math.min(Math.max(page + (i.customId === 'next' ? 1 : -1), 0), pages.length - 1);
    await i.update(view()).catch(noop);
  });
  collector.on('end', () => void sent.edit({ components: [] }).catch(noop));
}

