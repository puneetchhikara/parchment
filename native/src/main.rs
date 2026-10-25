use eframe::egui::{self, Color32, Pos2, Rect, Rounding, Stroke, Vec2};

#[derive(Clone, Debug, PartialEq)]
pub enum ShapeKind {
    StickyNote { color: String },
    Rectangle,
    Circle,
    Diamond,
    Triangle,
    Frame { name: String },
    Arrow { start: Pos2, end: Pos2 },
}

#[derive(Clone, Debug)]
pub struct CanvasItem {
    pub id: usize,
    pub pos: Pos2,
    pub size: Vec2,
    pub text: String,
    pub kind: ShapeKind,
    pub is_locked: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Tool {
    Select,
    StickyNote,
    Shape,
    Text,
    Arrow,
    Frame,
}

#[derive(Clone, Debug)]
pub struct DraggedTool {
    pub kind: ShapeKind,
    pub preview_text: String,
}

pub struct ParchmentApp {
    pub title: String,
    pub shapes: Vec<CanvasItem>,
    pub selected_id: Option<usize>,
    pub active_tool: Tool,
    pub selected_sticky_color: String,
    pub pan: Vec2,
    pub zoom: f32,
    pub next_id: usize,
    pub is_editing_title: bool,
    pub dragged_tool: Option<DraggedTool>,
    pub history: Vec<Vec<CanvasItem>>,
    pub redo_stack: Vec<Vec<CanvasItem>>,
    pub show_help: bool,
    pub show_copilot: bool,
    pub copilot_prompt: String,
}

impl Default for ParchmentApp {
    fn default() -> Self {
        let mut app = Self {
            title: "Interaction Design | CD 2023 | Sem 5 | Monsoon 2025".to_string(),
            shapes: Vec::new(),
            selected_id: None,
            active_tool: Tool::Select,
            selected_sticky_color: "yellow".to_string(),
            pan: Vec2::new(100.0, 80.0),
            zoom: 1.0,
            next_id: 1,
            is_editing_title: false,
            dragged_tool: None,
            history: Vec::new(),
            redo_stack: Vec::new(),
            show_help: false,
            show_copilot: false,
            copilot_prompt: String::new(),
        };
        app.load_sample_replica_board();
        app
    }
}

impl ParchmentApp {
    pub fn new(_cc: &eframe::CreationContext<'_>) -> Self {
        Self::default()
    }

    pub fn color_from_name(name: &str) -> Color32 {
        match name {
            "yellow" => Color32::from_rgb(255, 249, 177),     // Miro Aura Yellow
            "light-green" => Color32::from_rgb(213, 246, 146),// Miro Aura Green
            "light-blue" => Color32::from_rgb(192, 235, 249), // Miro Aura Blue
            "light-red" => Color32::from_rgb(255, 210, 223),  // Miro Aura Pink
            "orange" => Color32::from_rgb(255, 223, 160),     // Miro Aura Orange
            "light-violet" => Color32::from_rgb(229, 192, 230),// Miro Aura Violet
            "grey" => Color32::from_rgb(238, 240, 242),       // Miro Aura Grey
            _ => Color32::from_rgb(255, 249, 177),
        }
    }

    pub fn record_history(&mut self) {
        self.history.push(self.shapes.clone());
        self.redo_stack.clear();
        if self.history.len() > 30 {
            self.history.remove(0);
        }
    }

    pub fn undo(&mut self) {
        if let Some(prev) = self.history.pop() {
            self.redo_stack.push(self.shapes.clone());
            self.shapes = prev;
            self.selected_id = None;
        }
    }

    pub fn redo(&mut self) {
        if let Some(next) = self.redo_stack.pop() {
            self.history.push(self.shapes.clone());
            self.shapes = next;
            self.selected_id = None;
        }
    }

    pub fn load_sample_replica_board(&mut self) {
        self.shapes.clear();
        let mut id = 1;

        // Row 1: References & Teams
        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(100.0, 100.0),
            size: Vec2::new(440.0, 220.0),
            text: String::new(),
            kind: ShapeKind::Frame { name: "References".to_string() },
            is_locked: false,
        });

        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(580.0, 100.0),
            size: Vec2::new(440.0, 220.0),
            text: String::new(),
            kind: ShapeKind::Frame { name: "Team 1".to_string() },
            is_locked: false,
        });

        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(600.0, 150.0),
            size: Vec2::new(130.0, 130.0),
            text: "Aditi\nLead Research".to_string(),
            kind: ShapeKind::StickyNote { color: "yellow".to_string() },
            is_locked: false,
        });

        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(750.0, 150.0),
            size: Vec2::new(130.0, 130.0),
            text: "Swadha\nUI Designer".to_string(),
            kind: ShapeKind::StickyNote { color: "light-green".to_string() },
            is_locked: false,
        });

        // Row 3: Project Ideas with Miro Yellow & Green Stickies
        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(100.0, 420.0),
            size: Vec2::new(440.0, 240.0),
            text: String::new(),
            kind: ShapeKind::Frame { name: "Project Ideas".to_string() },
            is_locked: false,
        });

        let ideas = [
            "1. Local Art Discovery",
            "2. Artisan Network",
            "3. Raw Music Detector",
            "4. Workshop Critique",
        ];

        for (i, idea) in ideas.iter().enumerate() {
            self.shapes.push(CanvasItem {
                id: { id += 1; id },
                pos: Pos2::new(120.0 + (i as f32) * 105.0, 480.0),
                size: Vec2::new(95.0, 110.0),
                text: idea.to_string(),
                kind: ShapeKind::StickyNote {
                    color: if i % 2 == 0 { "yellow".to_string() } else { "light-green".to_string() },
                },
                is_locked: false,
            });
        }

        // Row 4: Brief Section
        self.shapes.push(CanvasItem {
            id: { id += 1; id },
            pos: Pos2::new(100.0, 720.0),
            size: Vec2::new(440.0, 200.0),
            text: "An app which would help find local markets,\nart, food and music near you.".to_string(),
            kind: ShapeKind::Rectangle,
            is_locked: false,
        });

        self.next_id = id + 1;
    }

    pub fn screen_to_canvas(&self, screen_pos: Pos2) -> Pos2 {
        Pos2::new(
            (screen_pos.x - self.pan.x) / self.zoom,
            (screen_pos.y - self.pan.y) / self.zoom,
        )
    }

    pub fn canvas_to_screen(&self, canvas_pos: Pos2) -> Pos2 {
        Pos2::new(
            canvas_pos.x * self.zoom + self.pan.x,
            canvas_pos.y * self.zoom + self.pan.y,
        )
    }
}

impl eframe::App for ParchmentApp {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        let is_dragging_tool = self.dragged_tool.is_some();

        // -------------------------------------------------------------
        // TOP HEADER BAR (MIRO STYLE)
        // -------------------------------------------------------------
        egui::TopBottomPanel::top("top_header")
            .exact_height(50.0)
            .show(ctx, |ui| {
                ui.horizontal_centered(|ui| {
                    ui.add_space(8.0);

                    // Miro Brand Ribbon
                    ui.label(
                        egui::RichText::new("miro")
                            .font(egui::FontId::proportional(22.0))
                            .strong()
                            .color(Color32::from_rgb(5, 0, 56)),
                    );

                    ui.add_space(16.0);

                    // Editable Board Title
                    if self.is_editing_title {
                        let resp = ui.text_edit_singleline(&mut self.title);
                        if resp.lost_focus() || ui.input(|i| i.key_pressed(egui::Key::Enter)) {
                            self.is_editing_title = false;
                        }
                    } else {
                        if ui.button(egui::RichText::new(&self.title).strong().size(14.0)).clicked() {
                            self.is_editing_title = true;
                        }
                    }

                    // 100% Offline Badge
                    ui.label(
                        egui::RichText::new("🟢 Local • Offline")
                            .color(Color32::from_rgb(22, 101, 52))
                            .size(11.0),
                    );

                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        ui.add_space(12.0);

                        // Miro Blue Share Button
                        let share_btn = egui::Button::new(
                            egui::RichText::new("Share")
                                .color(Color32::WHITE)
                                .strong()
                                .size(13.0),
                        )
                        .fill(Color32::from_rgb(66, 98, 255))
                        .rounding(Rounding::same(6.0));

                        if ui.add(share_btn).clicked() {
                            self.show_help = true;
                        }

                        // Sample board reset button
                        if ui.button("Load Sample").clicked() {
                            self.record_history();
                            self.load_sample_replica_board();
                        }
                    });
                });
            });

        // -------------------------------------------------------------
        // MAIN CANVAS AREA (DOTTED GRID + ZOOM + PAN + DRAG-DROP)
        // -------------------------------------------------------------
        egui::CentralPanel::default().show(ctx, |ui| {
            let (response, painter) = ui.allocate_painter(ui.available_size(), egui::Sense::click_and_drag());
            let canvas_rect = response.rect;

            // Handle Panning with Middle Click, Right Drag, or Dragging Canvas Background
            if response.dragged() && self.active_tool == Tool::Select && self.selected_id.is_none() {
                self.pan += response.drag_delta();
            }

            // Handle Zooming with Scroll Wheel
            let scroll_delta = ui.input(|i| i.raw_scroll_delta.y);
            if scroll_delta != 0.0 {
                let zoom_factor = if scroll_delta > 0.0 { 1.1 } else { 0.9 };
                self.zoom = (self.zoom * zoom_factor).clamp(0.08, 4.0);
            }

            // Draw Subtle Miro Aura Dot Grid
            let grid_spacing = 24.0 * self.zoom;
            let offset_x = (self.pan.x % grid_spacing + grid_spacing) % grid_spacing;
            let offset_y = (self.pan.y % grid_spacing + grid_spacing) % grid_spacing;

            let mut x = canvas_rect.min.x + offset_x;
            while x < canvas_rect.max.x {
                let mut y = canvas_rect.min.y + offset_y;
                while y < canvas_rect.max.y {
                    painter.circle_filled(Pos2::new(x, y), 1.0, Color32::from_gray(215));
                    y += grid_spacing;
                }
                x += grid_spacing;
            }

            // Draw Canvas Shapes
            let shapes_clone = self.shapes.clone();
            for item in &shapes_clone {
                let screen_pos = self.canvas_to_screen(item.pos);
                let screen_size = item.size * self.zoom;
                let item_rect = Rect::from_min_size(screen_pos, screen_size);

                let is_selected = self.selected_id == Some(item.id);

                match &item.kind {
                    ShapeKind::StickyNote { color } => {
                        let fill = Self::color_from_name(color);
                        // Subtle Miro drop shadow
                        painter.rect_filled(
                            item_rect.translate(Vec2::new(0.0, 2.0 * self.zoom)),
                            Rounding::same(4.0 * self.zoom),
                            Color32::from_black_alpha(20),
                        );
                        // Sticky note body
                        painter.rect_filled(item_rect, Rounding::same(4.0 * self.zoom), fill);
                        if is_selected {
                            painter.rect_stroke(
                                item_rect,
                                Rounding::same(4.0 * self.zoom),
                                Stroke::new(2.0_f32, Color32::from_rgb(66, 98, 255)),
                            );
                        }

                        // Text content
                        if !item.text.is_empty() {
                            painter.text(
                                item_rect.min + Vec2::new(8.0, 8.0) * self.zoom,
                                egui::Align2::LEFT_TOP,
                                &item.text,
                                egui::FontId::proportional(12.0 * self.zoom),
                                Color32::from_rgb(20, 20, 20),
                            );
                        }
                    }
                    ShapeKind::Frame { name } => {
                        // Frame border
                        painter.rect_stroke(
                            item_rect,
                            Rounding::same(2.0),
                            Stroke::new(1.0_f32, Color32::from_gray(190)),
                        );
                        // Frame title header
                        painter.text(
                            item_rect.min + Vec2::new(0.0, -18.0 * self.zoom),
                            egui::Align2::LEFT_BOTTOM,
                            name,
                            egui::FontId::proportional(14.0 * self.zoom),
                            Color32::from_gray(90),
                        );
                    }
                    ShapeKind::Rectangle => {
                        painter.rect_filled(item_rect, Rounding::same(4.0), Color32::from_rgb(230, 240, 255));
                        painter.rect_stroke(item_rect, Rounding::same(4.0), Stroke::new(1.0_f32, Color32::from_rgb(100, 140, 255)));
                        if !item.text.is_empty() {
                            painter.text(
                                item_rect.center(),
                                egui::Align2::CENTER_CENTER,
                                &item.text,
                                egui::FontId::proportional(12.0 * self.zoom),
                                Color32::from_rgb(30, 30, 30),
                            );
                        }
                    }
                    _ => {}
                }

                // Check click selection on shape
                if response.clicked() {
                    if let Some(mouse_pos) = response.interact_pointer_pos() {
                        if item_rect.contains(mouse_pos) {
                            self.selected_id = Some(item.id);
                        }
                    }
                }
            }

            // Handle Drag & Drop Drop onto Canvas
            if ui.input(|i| i.pointer.any_released()) && is_dragging_tool {
                if let Some(mouse_pos) = ui.input(|i| i.pointer.hover_pos()) {
                    let canvas_pos = self.screen_to_canvas(mouse_pos);
                    if let Some(tool) = self.dragged_tool.take() {
                        self.record_history();
                        let new_id = self.next_id;
                        self.next_id += 1;

                        self.shapes.push(CanvasItem {
                            id: new_id,
                            pos: canvas_pos - Vec2::new(60.0, 60.0),
                            size: Vec2::new(130.0, 130.0),
                            text: tool.preview_text,
                            kind: tool.kind,
                            is_locked: false,
                        });
                        self.selected_id = Some(new_id);
                    }
                }
                self.dragged_tool = None;
            }

            // Draw Drag Preview Ghost under Mouse Cursor
            if let Some(tool) = &self.dragged_tool {
                if let Some(mouse_pos) = ui.input(|i| i.pointer.hover_pos()) {
                    let preview_rect = Rect::from_center_size(mouse_pos, Vec2::new(100.0, 100.0) * self.zoom);
                    let fill = match &tool.kind {
                        ShapeKind::StickyNote { color } => Self::color_from_name(color),
                        _ => Color32::from_rgb(220, 235, 255),
                    };
                    painter.rect_filled(preview_rect, Rounding::same(4.0), Color32::from_rgba_unmultiplied(fill.r(), fill.g(), fill.b(), 180));
                    painter.rect_stroke(preview_rect, Rounding::same(4.0), Stroke::new(1.5_f32, Color32::from_rgb(66, 98, 255)));
                }
            }

            // -------------------------------------------------------------
            // FLOATING CONTEXT TOOLBAR (ABOVE SELECTION)
            // -------------------------------------------------------------
            if let Some(sel_id) = self.selected_id {
                if let Some(item) = self.shapes.iter().find(|s| s.id == sel_id) {
                    let screen_pos = self.canvas_to_screen(item.pos);
                    let context_pos = Pos2::new(screen_pos.x + item.size.x * self.zoom * 0.5, screen_pos.y - 42.0);

                    let context_rect = Rect::from_center_size(context_pos, Vec2::new(180.0, 34.0));
                    painter.rect_filled(context_rect, Rounding::same(8.0), Color32::WHITE);
                    painter.rect_stroke(context_rect, Rounding::same(8.0), Stroke::new(1.0_f32, Color32::from_gray(220)));

                    // Paint Color Swatches inside context toolbar
                    let colors = ["yellow", "light-green", "light-blue", "light-red", "orange"];
                    for (i, c_name) in colors.iter().enumerate() {
                        let dot_pos = Pos2::new(context_rect.min.x + 16.0 + (i as f32) * 24.0, context_rect.center().y);
                        painter.circle_filled(dot_pos, 8.0, Self::color_from_name(c_name));

                        // Check click on swatch
                        if response.clicked() {
                            if let Some(m_pos) = response.interact_pointer_pos() {
                                if m_pos.distance(dot_pos) <= 9.0 {
                                    self.record_history();
                                    if let Some(target) = self.shapes.iter_mut().find(|s| s.id == sel_id) {
                                        target.kind = ShapeKind::StickyNote { color: c_name.to_string() };
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });

        // -------------------------------------------------------------
        // FLOATING LEFT CREATION TOOLBAR (WITH DRAG & DROP SWATCHES)
        // -------------------------------------------------------------
        egui::Window::new("Miro Toolbar")
            .fixed_pos(Pos2::new(16.0, 70.0))
            .title_bar(false)
            .resizable(false)
            .collapsible(false)
            .frame(egui::Frame {
                inner_margin: egui::Margin::same(6.0),
                fill: Color32::WHITE,
                stroke: Stroke::new(1.0_f32, Color32::from_gray(220)),
                rounding: Rounding::same(8.0),
                shadow: egui::Shadow {
                    offset: Vec2::new(0.0, 4.0),
                    blur: 14.0,
                    spread: 0.0,
                    color: Color32::from_black_alpha(20),
                },
                ..Default::default()
            })
            .show(ctx, |ui| {
                ui.vertical_centered(|ui| {
                    // AI Purple Sparkle Button
                    let ai_btn = egui::Button::new(
                        egui::RichText::new("✨").color(Color32::WHITE).size(16.0),
                    )
                    .fill(Color32::from_rgb(139, 92, 246))
                    .rounding(Rounding::same(16.0));

                    if ui.add_sized(Vec2::new(32.0, 32.0), ai_btn).clicked() {
                        self.show_copilot = true;
                    }

                    ui.separator();

                    // Select Tool
                    if ui.selectable_label(self.active_tool == Tool::Select, "↖").clicked() {
                        self.active_tool = Tool::Select;
                    }

                    // Sticky Note Swatches (Click or Drag directly onto canvas!)
                    ui.label(egui::RichText::new("Stickies").size(10.0).color(Color32::from_gray(120)));
                    let sticky_colors = ["yellow", "light-green", "light-blue", "light-red", "orange"];
                    for c_name in sticky_colors {
                        let fill = Self::color_from_name(c_name);
                        let (rect, resp) = ui.allocate_exact_size(Vec2::new(26.0, 26.0), egui::Sense::click_and_drag());
                        ui.painter().rect_filled(rect, Rounding::same(4.0), fill);
                        ui.painter().rect_stroke(rect, Rounding::same(4.0), Stroke::new(1.0_f32, Color32::from_gray(200)));

                        if resp.drag_started() {
                            self.dragged_tool = Some(DraggedTool {
                                kind: ShapeKind::StickyNote { color: c_name.to_string() },
                                preview_text: "New Idea".to_string(),
                            });
                        }

                        if resp.clicked() {
                            self.record_history();
                            let new_id = self.next_id;
                            self.next_id += 1;
                            let center = self.screen_to_canvas(Pos2::new(400.0, 300.0));
                            self.shapes.push(CanvasItem {
                                id: new_id,
                                pos: center,
                                size: Vec2::new(130.0, 130.0),
                                text: "New Idea".to_string(),
                                kind: ShapeKind::StickyNote { color: c_name.to_string() },
                                is_locked: false,
                            });
                            self.selected_id = Some(new_id);
                        }
                    }

                    ui.separator();

                    // Undo / Redo
                    if ui.button("⮌").clicked() {
                        self.undo();
                    }
                    if ui.button("⮎").clicked() {
                        self.redo();
                    }
                });
            });

        // -------------------------------------------------------------
        // BOTTOM RIGHT ZOOM BAR
        // -------------------------------------------------------------
        egui::Window::new("Zoom Bar")
            .anchor(egui::Align2::RIGHT_BOTTOM, Vec2::new(-16.0, -16.0))
            .title_bar(false)
            .resizable(false)
            .collapsible(false)
            .frame(egui::Frame {
                inner_margin: egui::Margin::symmetric(8.0, 4.0),
                fill: Color32::WHITE,
                stroke: Stroke::new(1.0_f32, Color32::from_gray(220)),
                rounding: Rounding::same(8.0),
                shadow: egui::Shadow {
                    offset: Vec2::new(0.0, 2.0),
                    blur: 10.0,
                    spread: 0.0,
                    color: Color32::from_black_alpha(15),
                },
                ..Default::default()
            })
            .show(ctx, |ui| {
                ui.horizontal(|ui| {
                    if ui.button("-").clicked() {
                        self.zoom = (self.zoom * 0.85).max(0.1);
                    }
                    ui.label(format!("{}%", (self.zoom * 100.0).round() as i32));
                    if ui.button("+").clicked() {
                        self.zoom = (self.zoom * 1.15).min(3.0);
                    }
                    if ui.button("Fit").clicked() {
                        self.zoom = 1.0;
                        self.pan = Vec2::new(100.0, 80.0);
                    }
                });
            });

        // Help Modal
        if self.show_help {
            egui::Window::new("📜 Parchment Native (Offline Miro)")
                .open(&mut self.show_help)
                .show(ctx, |ui| {
                    ui.label("100% Offline native Rust whiteboard like ArtCraft PdfCraft.");
                    ui.separator();
                    ui.label("• Drag sticky color swatches from the left toolbar directly onto the board!");
                    ui.label("• Click any shape to view the floating Miro context menu.");
                    ui.label("• Scroll wheel zooms; drag background to pan.");
                });
        }
    }
}

fn main() {
    let native_options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([1280.0, 800.0])
            .with_title("Parchment — Native Offline Miro"),
        ..Default::default()
    };

    let res = eframe::run_native(
        "Parchment",
        native_options,
        Box::new(|cc| Ok(Box::new(ParchmentApp::new(cc)))),
    );

    if let Err(e) = res {
        eprintln!("CRASH ERROR: {:?}", e);
        std::fs::write("C:\\Users\\admin\\Documents\\AntiGravity Projects\\Parchment\\crash.txt", format!("CRASH: {:#?}", e)).ok();
    }
}
