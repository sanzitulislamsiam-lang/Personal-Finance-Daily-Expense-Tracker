<?php

namespace App\Mail;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** R19: the reminder e-mail. The text is escaped by Blade, so a bill name cannot inject HTML. */
class ReminderMail extends Mailable
{
    public function __construct(public string $heading, public string $body) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->heading);
    }

    public function content(): Content
    {
        return new Content(view: 'emails.reminder');
    }
}
