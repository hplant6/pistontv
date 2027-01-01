// The on-screen keyboard for the streaming websites, inside Chrome's sandbox.
//
// In Gaming Mode, Steam tells every program to use its GTK input method ("Steam"), which opens
// Steam's keyboard when a text field is chosen. Chrome is a Flatpak: its sandbox hasn't got that
// module, nor a `steam` to run, so no keyboard came up. This one answers to the same name. It
// can't open the keyboard from in there; it adds a line to a file, and pistonTV, outside, opens
// it (src/main/chromeKeyboard.ts). Nothing typed is ever written: only that a keyboard is wanted.
//
// Steam's own module asks each time a field gets focus. Chrome moves focus in and out a few times
// as a click *leaves* a field for a button, so that one asks then too. This waits for the focus to
// settle, and asks only if it ended in a field.
//
// The GTK 3 declarations needed are written out here (its ABI is frozen), so building it takes
// gcc alone: see build.sh.
#define _GNU_SOURCE
#include <fcntl.h>
#include <stddef.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

typedef unsigned long GType;
typedef struct { void *g_class; unsigned ref_count; void *qdata; void *priv; } GtkIMContext;
typedef struct {
  GType g_type; void *construct_properties; void *constructor; void *set_property; void *get_property;
  void *dispose; void (*finalize)(void *); void *dispatch_properties_changed; void *notify; void *constructed;
  size_t flags; void *pdummy[6];
  void *preedit_start, *preedit_end, *preedit_changed, *commit, *retrieve_surrounding, *delete_surrounding;
  void *set_client_window, *get_preedit_string;
  int (*filter_keypress)(GtkIMContext *, void *event);
  void (*focus_in)(GtkIMContext *);
  void (*focus_out)(GtkIMContext *);
  void *reset, *set_cursor_location, *set_use_preedit, *set_surrounding, *get_surrounding, *reserved[6];
} GtkIMContextClass;
_Static_assert(offsetof(GtkIMContextClass, filter_keypress) == 0xc8, "GtkIMContextClass");
typedef struct { int type; void *window; signed char send_event; unsigned time, state, keyval; } GdkEventKey;
_Static_assert(offsetof(GdkEventKey, keyval) == 0x1c, "GdkEventKey");
typedef struct {
  unsigned short class_size; void *base_init, *base_finalize; void (*class_init)(void *, void *); void *class_finalize;
  const void *class_data; unsigned short instance_size, n_preallocs; void *instance_init; const void *value_table;
} GTypeInfo;
typedef struct { const char *id, *name, *domain, *domain_dir, *locales; } GtkIMContextInfo;

extern GType gtk_im_context_get_type(void);
extern unsigned gdk_keyval_to_unicode(unsigned);
extern GType g_type_module_register_type(void *, GType, const char *, const GTypeInfo *, unsigned);
extern int g_type_module_use(void *);
extern void *g_type_class_peek_parent(void *);
extern void *g_object_new(GType, const char *, ...);
extern void g_signal_emit_by_name(void *, const char *, ...);
extern int g_unichar_iscntrl(unsigned);
extern int g_unichar_to_utf8(unsigned, char *);
extern unsigned g_timeout_add(unsigned, int (*)(void *), void *);
extern int g_source_remove(unsigned);
extern int g_strcmp0(const char *, const char *);

#define SETTLE_MS 80
#define KEY_PRESS 8
#define CONTROL_OR_ALT ((1u << 2) | (1u << 3))

static GType type;
static GtkIMContextClass *parent;
static GtkIMContext *focused; // the field's context, while one has the focus
static unsigned settling;

static int ask(void *unused) {
  (void)unused;
  settling = 0;
  const char *home = getenv("HOME");
  char path[1024];
  if (!focused || !home || snprintf(path, sizeof path, "%s/.var/app/com.google.Chrome/vaportv/keyboard-wanted", home) >= (int)sizeof path) return 0;
  int fd = open(path, O_WRONLY | O_APPEND | O_CREAT | O_CLOEXEC, 0600);
  if (fd < 0) return 0;
  if (write(fd, "1\n", 2) < 0) { /* No keyboard this time; the next field asks again. */ }
  close(fd);
  return 0;
}

static void settle(GtkIMContext *now) {
  focused = now;
  if (settling) g_source_remove(settling);
  settling = now ? g_timeout_add(SETTLE_MS, ask, NULL) : 0;
}

static void focus_in(GtkIMContext *context) { settle(context); }
static void focus_out(GtkIMContext *context) { if (focused == context) settle(NULL); }

static void finalize(void *context) {
  if (focused == context) settle(NULL);
  parent->finalize(context);
}

/** Keys become text, as in Steam's module; shortcuts (Ctrl, Alt) are left to Chrome. */
static int filter_keypress(GtkIMContext *context, void *event) {
  const GdkEventKey *key = event;
  if (key->type != KEY_PRESS || (key->state & CONTROL_OR_ALT)) return 0;
  unsigned c = gdk_keyval_to_unicode(key->keyval);
  if (!c || g_unichar_iscntrl(c)) return 0;
  char text[7];
  text[g_unichar_to_utf8(c, text)] = '\0';
  g_signal_emit_by_name(context, "commit", text);
  return 1;
}

static void class_init(void *klass, void *data) {
  (void)data;
  GtkIMContextClass *c = klass;
  parent = g_type_class_peek_parent(klass);
  c->finalize = finalize;
  c->filter_keypress = filter_keypress;
  c->focus_in = focus_in;
  c->focus_out = focus_out;
}

static const GtkIMContextInfo info = { "Steam", "pistonTV (Steam's keyboard)", "", "", "" };
static const GtkIMContextInfo *infos[] = { &info };

void im_module_init(void *module) {
  static const GTypeInfo about = { .class_size = sizeof(GtkIMContextClass), .class_init = class_init, .instance_size = sizeof(GtkIMContext) };
  type = g_type_module_register_type(module, gtk_im_context_get_type(), "PistonTVIMContext", &about, 0);
  g_type_module_use(module); // stays loaded: its timer may be waiting
}
void im_module_exit(void) {}
void im_module_list(const GtkIMContextInfo ***contexts, int *n) { *contexts = infos; *n = 1; }
GtkIMContext *im_module_create(const char *id) { return g_strcmp0(id, "Steam") == 0 ? g_object_new(type, NULL) : NULL; }
