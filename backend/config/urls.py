from django.contrib import admin
from django.urls import include, path

admin.site.site_header = "Darul Arqam — администрирование"
admin.site.site_title = "Darul Arqam"
admin.site.index_title = "Управление школой"

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("school.urls")),
]
