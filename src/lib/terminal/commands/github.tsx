import React from 'react';
import { Command } from '../types';
import { HELP_MENU } from './help-menu';
import { Github } from '@/components/shellfolio/outputs';

export const githubCommand: Command = {
    name: 'github',
    aliases: ['gh'],
    description: HELP_MENU.github,
    execute: () => <Github />,
};
