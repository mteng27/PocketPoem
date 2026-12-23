import os
app=os.environ['APP']
format='UDZO'
size='18m'
files=[app]
symlinks={'Applications':'/Applications'}
icon=os.path.join(app,'Contents/Resources/Poem.icns')
icon_locations={'随身诗.app':(159,186),'Applications':(461,186)}
background=os.path.join(os.environ['T'],'install.png')
window_rect=((175,140),(620,370))
icon_size=106
text_size=13
show_status_bar=False
show_tab_view=False
show_toolbar=False
show_pathbar=False
show_sidebar=False
default_view='icon-view'
